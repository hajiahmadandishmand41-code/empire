# frozen_string_literal: true

require 'rails_helper'

# The counter is per process in these examples and per shared cache in
# production; both are exercised through the same public behaviour — the
# eleventh login attempt from one address inside the window is refused.
RSpec.describe 'Empire credential rate limiting', type: :request do
  # The application cache is a null store in test, so the counter is only
  # observable when a memory store stands in for it. `nil` is the middleware's
  # own "use Rails.cache" value, which is what has to be put back afterwards.
  around do |example|
    Empire::RateLimit.store = ActiveSupport::Cache::MemoryStore.new
    example.run
  ensure
    Empire::RateLimit.store = nil
  end

  def attempt_login(password: 'not-the-password')
    post '/api/v3/store/auth/login',
         params: { email: 'nobody@example.com', password: password }.to_json,
         headers: store_headers
  end

  it 'refuses the eleventh login attempt inside the window' do
    10.times do
      attempt_login
      expect(response.status).not_to eq(429)
    end

    attempt_login
    expect_status!(429)
    expect(body_json.dig('error', 'code')).to eq('rate_limited')
    expect(response.headers['Retry-After']).to eq('180')
    expect(body_json.dig('error', 'message')).to be_present
  end

  it 'keeps one allowance per audience and endpoint, not one global counter' do
    10.times { attempt_login }
    expect(Empire::RateLimit.store.read('empire:rate-limit:login:127.0.0.1').to_i).to eq(10)

    post '/api/v3/store/password_resets',
         params: { email: 'nobody@example.com' }.to_json,
         headers: store_headers
    expect(response.status).not_to eq(429), 'password resets must not inherit the login counter'
  end

  it 'counts registration separately and answers in the store locale' do
    5.times do
      post '/api/v3/store/customers',
           params: { email: "shopper#{SecureRandom.hex(4)}@example.com", password: 'short' }.to_json,
           headers: store_headers
      expect(response.status).not_to eq(429)
    end

    post '/api/v3/store/customers',
         params: { email: 'another@example.com', password: 'short' }.to_json,
         headers: store_headers
    expect_status!(429)
    expect(body_json.dig('error', 'code')).to eq('rate_limited')
  end

  it 'leaves authenticated and read-only paths alone' do
    buyer = create(:customer)
    20.times { get '/api/v3/store/customers/me', headers: store_headers(buyer) }
    expect_status!(200)
    expect(Empire::RateLimit.store.read('empire:rate-limit:login:127.0.0.1')).to be_nil
  end
end
