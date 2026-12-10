# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'API CORS', type: :request do
  let(:origin) { 'https://seller.example.test' }

  before do
    Spree::AllowedOrigin.create!(store: empire_store, origin: origin)
  end

  it 'allows an approved Seller Dashboard origin to preflight Seller API requests with credentials' do
    options '/api/v3/seller/empire/quotes', headers: preflight_headers(origin)

    expect(response).to have_http_status(:ok)
    expect(response.headers['Access-Control-Allow-Origin']).to eq(origin)
    expect(response.headers['Access-Control-Allow-Credentials']).to eq('true')
    expect(response.headers['Access-Control-Allow-Methods']).to include('POST')
  end

  it 'does not grant Seller API CORS access to an origin outside Spree Allowed Origins' do
    options '/api/v3/seller/empire/quotes', headers: preflight_headers('https://untrusted.example.test')

    expect(response.headers).not_to have_key('Access-Control-Allow-Origin')
  end

  private

  def preflight_headers(request_origin)
    {
      'HTTP_ORIGIN' => request_origin,
      'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
      'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'authorization,content-type,x-spree-seller-id'
    }
  end
end
