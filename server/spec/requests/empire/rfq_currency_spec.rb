# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Empire RFQ currency', type: :request do
  let(:buyer) { create(:customer) }
  let(:seller) { create(:seller, :approved, store: empire_store) }
  let(:seller_user) { create(:admin_user, :without_admin_role).tap { |user| seller.add_user(user) } }

  it 'snapshots the store currency on the RFQ and the RFQ currency on its quote' do
    empire_store.update!(supported_currencies: 'AFN,USD', default_currency: 'USD')
    post '/api/v3/store/empire/rfqs', params: { title: 'Test RFQ', requested_quantity: 2, currency: 'AFN' }.to_json,
                                      headers: store_headers(buyer)
    expect_status!(201)
    rfq = Empire::Rfq.find(body_json.fetch('id'))
    expect(body_json['currency']).to eq('USD')
    expect(rfq.currency).to eq('USD')

    # The quote must retain the agreement currency even if the store changes later.
    empire_store.update!(default_currency: 'AFN')
    post '/api/v3/seller/empire/quotes', params: { rfq_id: rfq.id, amount: '123.45', currency: 'AFN' }.to_json,
                                         headers: seller_headers(seller_user, seller)
    expect_status!(201)
    quote = Empire::Quote.find(body_json.fetch('id'))
    expect(body_json['currency']).to eq('USD')
    expect(quote.currency).to eq('USD')
    expect(quote.amount).to eq(BigDecimal('123.45'))
    expect(rfq.reload.currency).to eq('USD')
  end

  it 'uses AFN when that is the store currency' do
    post '/api/v3/store/empire/rfqs', params: { title: 'AFN RFQ', requested_quantity: 1 }.to_json,
                                      headers: store_headers(buyer)
    expect_status!(201)
    expect(body_json['currency']).to eq('AFN')
  end
end
