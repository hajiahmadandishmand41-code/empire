# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Empire API collection contracts', type: :request do
  let(:buyer) { create(:customer) }
  let(:admin) { create(:admin_user, :without_admin_role).tap { |user| empire_store.add_user(user) } }
  let(:seller) { create(:seller, :approved, store: empire_store) }
  let(:seller_user) { create(:admin_user, :without_admin_role).tap { |user| seller.add_user(user) } }
  let(:product) { create(:product, store: empire_store) }

  def request_page(path, headers)
    get path, params: { page: 2, limit: 2 }, headers: headers
    expect_status!(200)
    payload = body_json
    expect(payload['data']).to be_an(Array)
    expect(payload['meta']).to include(
      'page' => 2,
      'limit' => 2,
      'count' => be >= 3,
      'pages' => be >= 2,
      'in' => payload['data'].length
    )
    expect(payload['meta'].keys).to include('from', 'to', 'previous', 'next')
    expect(payload['data'].length).to be <= 2
    payload
  end

  def select_query_count(&)
    statements = []
    callback = lambda do |_name, _started, _finished, _unique_id, payload|
      sql = payload[:sql].to_s
      statements << sql if sql.match?(/\A\s*SELECT\b/i) && payload[:name] != 'SCHEMA'
    end

    ActiveSupport::Notifications.subscribed(callback, 'sql.active_record', &)
    statements.length
  end

  def build_company_rfq(customer:, assigned_seller:, variant:)
    company = create(:company, store: empire_store)
    create(:company_membership, company: company, customer: customer)
    rfq = create(:empire_rfq, store: empire_store, customer: customer, company: company,
                              seller: assigned_seller, variant: variant)
    create(:empire_quote, rfq: rfq, seller: assigned_seller)
    rfq
  end

  def create_payout_request(assigned_seller:, reviewer:, payout: nil)
    create(:empire_payout_request, seller: assigned_seller, reviewed_by: reviewer,
                                   reviewed_at: Time.current, payout: payout, status: :approved)
  end

  def create_payout_with_sweep(assigned_seller:, reviewer:)
    request = create(:empire_payout_request, seller: assigned_seller, currency: 'AFN')
    create(:seller_transfer, seller: assigned_seller, store: empire_store, currency: 'AFN', amount: '1080.00',
                             status: 'completed',
                             order: create(:completed_order_with_totals, store: empire_store, seller: assigned_seller,
                                                                         currency: 'AFN'))
    result = Empire::ReviewPayoutRequest.call(request: request, reviewer: reviewer, approve: true,
                                              expected_amount: '1080.00')
    expect(result).to be_success
    request.reload
  end

  it 'paginates every Empire index and retains existing list envelopes' do
    3.times do |index|
      Empire::Province.create!(code: "QZ#{index}", name: "ولایت #{index}", name_en: "Province #{index}", active: true)
      create(:empire_rfq, store: empire_store, customer: buyer)
      create_payout_request(assigned_seller: seller, reviewer: admin)
    end

    3.times do
      rfq = create(:empire_rfq, store: empire_store, customer: buyer)
      create(:empire_quote, rfq: rfq, seller: seller)
    end

    request_page('/api/v3/store/empire/provinces', store_headers(buyer))
    request_page('/api/v3/store/empire/rfqs', store_headers(buyer))
    request_page('/api/v3/admin/empire/rfqs', admin_headers(admin))
    request_page('/api/v3/seller/empire/rfqs', seller_headers(seller_user, seller))
    request_page('/api/v3/seller/empire/quotes', seller_headers(seller_user, seller))
    request_page('/api/v3/seller/empire/payout_requests', seller_headers(seller_user, seller))
    request_page('/api/v3/admin/empire/payout_requests', admin_headers(admin))
  end

  it 'uses the default page size and clamps oversized limits' do
    28.times do |index|
      Empire::Province.create!(code: "QZ#{index.to_s.rjust(2, '0')}", name: "ولایت #{index}",
                               name_en: "Test Province #{index}", active: true)
    end

    get '/api/v3/store/empire/provinces', params: { page: '-1', limit: '0' }, headers: store_headers(buyer)
    expect_status!(200)
    expect(body_json.dig('meta', 'page')).to eq(1)
    expect(body_json.dig('meta', 'limit')).to eq(25)
    expect(body_json['data'].length).to eq(25)

    get '/api/v3/store/empire/provinces', params: { page: '1', limit: '9999' }, headers: store_headers(buyer)
    expect_status!(200)
    expect(body_json.dig('meta', 'limit')).to eq(100)
    expect(body_json['data'].length).to eq([body_json.dig('meta', 'count'), 100].min)
  end

  it 'falls back to safe pagination defaults for malformed parameters' do
    get '/api/v3/store/empire/provinces', params: { page: 'next', limit: 'many' }, headers: store_headers(buyer)

    expect_status!(200)
    expect(body_json.dig('meta', 'page')).to eq(1)
    expect(body_json.dig('meta', 'limit')).to eq(25)
    expect(body_json.dig('meta', 'in')).to eq(body_json['data'].length)
  end

  it 'returns an empty page with truthful range metadata past the final page' do
    Empire::Province.create!(code: 'ZZ1', name: 'ولایت آزمایشی', name_en: 'Boundary Province', active: true)

    get '/api/v3/store/empire/provinces', params: { page: 999, limit: 1 }, headers: store_headers(buyer)

    expect_status!(200)
    expect(body_json['data']).to be_empty
    expect(body_json['meta']).to include(
      'page' => 999,
      'limit' => 1,
      'from' => nil,
      'to' => nil,
      'in' => 0,
      'next' => nil
    )
  end

  it 'returns zero-result metadata for empty seller collections' do
    get '/api/v3/seller/empire/quotes', headers: seller_headers(seller_user, seller)

    expect_status!(200)
    expect(body_json).to include('data' => [])
    expect(body_json['meta']).to include('count' => 0, 'pages' => 0, 'from' => nil, 'to' => nil, 'previous' => nil, 'next' => nil)

    get '/api/v3/seller/empire/payout_requests', headers: seller_headers(seller_user, seller)

    expect_status!(200)
    expect(body_json).to include('data' => [])
    expect(body_json['meta']).to include('count' => 0, 'pages' => 0, 'from' => nil, 'to' => nil)

    get '/api/v3/seller/empire/rfqs', headers: seller_headers(seller_user, seller)

    expect_status!(200)
    expect(body_json).to include('data' => [])
    expect(body_json['meta']).to include('count' => 0, 'pages' => 0, 'from' => nil, 'to' => nil)
  end

  it 'isolates seller quote and payout-request lists to the authenticated seller' do
    other_seller = create(:seller, :approved, store: empire_store)
    own_quote = create(:empire_quote, rfq: create(:empire_rfq, store: empire_store, customer: buyer), seller: seller)
    create(:empire_quote, rfq: create(:empire_rfq, store: empire_store, customer: buyer), seller: other_seller)
    own_request = create_payout_request(assigned_seller: seller, reviewer: admin)
    create_payout_request(assigned_seller: other_seller, reviewer: admin)
    headers = seller_headers(seller_user, seller)

    get '/api/v3/seller/empire/quotes', headers: headers

    expect_status!(200)
    expect(body_json['data'].map { |row| row['id'] }).to contain_exactly(own_quote.id)

    get '/api/v3/seller/empire/payout_requests', headers: headers

    expect_status!(200)
    expect(body_json['data'].map { |row| row['id'] }).to contain_exactly(own_request.id)

    # The inbox shows requests addressed to this seller and the ones addressed
    # to nobody; another merchant's pipeline stays invisible.
    mine = create(:empire_rfq, store: empire_store, customer: buyer, seller: seller)
    open_to_all = create(:empire_rfq, store: empire_store, customer: buyer)
    theirs = create(:empire_rfq, store: empire_store, customer: buyer, seller: other_seller)

    get '/api/v3/seller/empire/rfqs', headers: headers

    expect_status!(200)
    ids = body_json['data'].map { |row| row['id'] }
    # The RFQs built earlier in this example address nobody, so they are open
    # to this seller too; what matters is that the addressed ones arrive and
    # another merchant's never does.
    expect(ids).to include(mine.id, open_to_all.id)
    expect(ids).not_to include(theirs.id)
  end

  it 'keeps the existing serialized fields for all Empire resource lists and RFQ show' do
    rfq = create(:empire_rfq, store: empire_store, customer: buyer)
    quote = create(:empire_quote, rfq: rfq, seller: seller)
    payout_request = create_payout_request(assigned_seller: seller, reviewer: admin)
    province = Empire::Province.create!(code: 'QZ8', name: 'ولایت نمونه', name_en: 'Sample Province', active: true)
    district = Empire::District.create!(province: province, name: 'District B', name_en: 'District B', active: true)
    first_district = Empire::District.create!(province: province, name: 'District A', name_en: 'District A', active: true)
    Empire::District.create!(province: province, name: 'District C', name_en: 'District C', active: false)

    get "/api/v3/store/empire/rfqs/#{rfq.id}", headers: store_headers(buyer)
    expect_status!(200)
    expect(body_json.keys).to include('id', 'title', 'description', 'status', 'requested_quantity', 'currency',
                                      'budget_min', 'budget_max', 'company_id', 'variant_id', 'seller_id',
                                      'expires_at', 'created_at', 'quotes')
    expect(body_json.dig('quotes', 0)).to include(
      'id' => quote.id,
      'rfq_id' => rfq.id,
      'seller_id' => seller.prefixed_id,
      'amount' => quote.amount.to_s,
      'currency' => quote.currency,
      'status' => quote.status,
      'notes' => quote.notes
    )

    get '/api/v3/admin/empire/rfqs', headers: admin_headers(admin)
    expect_status!(200)
    expect(body_json['data'].first.keys).to contain_exactly(
      'id', 'title', 'customer_id', 'company_id', 'status', 'currency', 'requested_quantity', 'created_at'
    )

    get '/api/v3/seller/empire/quotes', headers: seller_headers(seller_user, seller)
    expect_status!(200)
    expect(body_json['data'].first.keys).to contain_exactly('id', 'rfq_id', 'seller_id', 'amount', 'currency', 'status', 'notes')

    get '/api/v3/admin/empire/payout_requests', headers: admin_headers(admin)
    expect_status!(200)
    expect(body_json['data'].first.keys).to contain_exactly(
      'id', 'seller_id', 'seller_name', 'status', 'currency', 'note', 'rejection_reason',
      'expected_amount', 'minimum_payout_amount', 'payout_id', 'payout_amount', 'reviewed_by_id', 'reviewed_at',
      'first_approved_by_id', 'first_approved_at', 'first_approved_amount', 'dual_approval_threshold'
    )
    expect(body_json['data'].first['expected_amount']).to eq('0.0')
    expect(body_json['data'].find { |row| row['id'] == payout_request.id }['reviewed_by_id']).to eq(admin.prefixed_id)

    get '/api/v3/seller/empire/payout_requests', headers: seller_headers(seller_user, seller)
    expect_status!(200)
    expect(body_json['data'].first.keys).to contain_exactly('id', 'status', 'currency', 'note', 'payout_id', 'created_at')

    get "/api/v3/store/empire/provinces/#{province.id}", headers: store_headers(buyer)
    expect_status!(200)
    expect(body_json.keys).to contain_exactly('id', 'code', 'name', 'name_dari', 'name_english', 'translation_status', 'districts')
    expect(body_json['districts'].map { |row| row['id'] }).to eq([first_district.id, district.id])
    expect(body_json.dig('districts', 0)).to include('id' => first_district.id, 'name' => first_district.name,
                                                     'name_dari' => first_district.name, 'name_english' => first_district.name_en)
  end

  it 'does not increase select-query count with larger Empire collections' do
    assigned_seller = seller
    customer = buyer
    variant = product.default_variant
    build_company_rfq(customer: customer, assigned_seller: assigned_seller, variant: variant)
    payout_request = create_payout_with_sweep(assigned_seller: assigned_seller, reviewer: admin)
    payout = payout_request.payout
    Empire::Province.create!(code: 'QZ7', name: 'ولایت آزمایشی', name_en: 'Test Province', active: true).tap do |province|
      Empire::District.create!(province: province, name: 'ناحیه آزمایشی', name_en: 'Test District', active: true)
    end

    requests = [
      ['/api/v3/store/empire/provinces', store_headers(customer)],
      ['/api/v3/store/empire/rfqs', store_headers(customer)],
      ['/api/v3/admin/empire/rfqs', admin_headers(admin)],
      ['/api/v3/seller/empire/quotes', seller_headers(seller_user, assigned_seller)],
      ['/api/v3/admin/empire/payout_requests', admin_headers(admin)],
      ['/api/v3/seller/empire/payout_requests', seller_headers(seller_user, assigned_seller)],
      ['/api/v3/seller/empire/rfqs', seller_headers(seller_user, assigned_seller)]
    ]
    baseline = requests.to_h do |path, headers|
      count = select_query_count do
        get path, params: { limit: 100 }, headers: headers
        expect_status!(200)
      end
      [path, count]
    end

    3.times do |index|
      build_company_rfq(customer: customer, assigned_seller: assigned_seller, variant: variant)
      create_payout_request(assigned_seller: assigned_seller, reviewer: admin, payout: payout)
      province = Empire::Province.create!(code: "QY#{index}", name: "ولایت #{index}", name_en: "Province #{index}", active: true)
      Empire::District.create!(province: province, name: "ناحیه #{index}", name_en: "District #{index}", active: true)
    end

    requests.each do |path, headers|
      expanded_count = select_query_count do
        get path, params: { limit: 100 }, headers: headers
        expect_status!(200)
      end
      failure_message = "#{path} used #{expanded_count} SELECTs for more records (baseline #{baseline.fetch(path)})"
      expect(expanded_count).to be <= baseline.fetch(path) + 2, failure_message
    end
  end

  it 'eager-loads quote sellers for RFQ show responses' do
    rfq = create(:empire_rfq, store: empire_store, customer: buyer)
    create(:empire_quote, rfq: rfq, seller: seller)
    path = "/api/v3/store/empire/rfqs/#{rfq.id}"
    headers = store_headers(buyer)
    baseline = select_query_count do
      get path, headers: headers
      expect_status!(200)
    end

    3.times do
      quote_seller = create(:seller, :approved, store: empire_store)
      create(:empire_quote, rfq: rfq, seller: quote_seller)
    end

    expanded_count = select_query_count do
      get path, headers: headers
      expect_status!(200)
    end
    expect(expanded_count).to be <= baseline + 2
  end
end
