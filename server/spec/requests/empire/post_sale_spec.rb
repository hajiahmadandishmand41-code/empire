# frozen_string_literal: true

require 'rails_helper'

# The post-sale seam: Empire publishes the ids and vocabularies the native
# Store API withholds, and nothing else. Opening return and claim records is
# Spree's own workflow through Spree's own endpoints, so these specs also pin
# down that Empire adds no write path of its own.
RSpec.describe 'Empire post-sale seam', type: :request do
  let(:buyer) { create(:customer) }
  let(:stranger) { create(:customer) }
  # completed_order_with_totals already ships its line items: the factory
  # creates a fulfillment, which creates one fulfillment item per line item.
  let(:order) do
    create(:completed_order_with_totals, store: empire_store, customer: buyer, currency: 'AFN').tap(&:reload)
  end
  let(:line_item) { order.line_items.first }
  let(:unit) { order.fulfillment_items.first }

  describe 'GET /api/v3/store/empire/orders/:order_id/fulfillment_items' do
    it 'requires authentication' do
      get "/api/v3/store/empire/orders/#{order.prefixed_id}/fulfillment_items",
          headers: { 'X-Spree-Api-Key' => publishable_key.token }
      expect_status!(401)
    end

    it 'publishes the shipped unit id the native return endpoint requires' do
      get "/api/v3/store/empire/orders/#{order.prefixed_id}/fulfillment_items", headers: store_headers(buyer)
      expect_status!(200)

      row = body_json.fetch('data').first
      expect(row['id']).to eq(unit.prefixed_id)
      expect(row['quantity']).to eq(unit.quantity)
      expect(row['returnable_quantity']).to eq(unit.quantity)
      expect(row['line_item_id']).to eq(line_item.prefixed_id)
      expect(row['variant_id']).to eq(line_item.variant.prefixed_id)
      expect(row['name']).to eq(line_item.variant.product.name)
      expect(body_json.dig('meta', 'order_id')).to eq(order.prefixed_id)
    end

    it 'reads the unit back so the native return endpoint accepts it' do
      get "/api/v3/store/empire/orders/#{order.prefixed_id}/fulfillment_items", headers: store_headers(buyer)
      unit_id = body_json.fetch('data').first.fetch('id')

      reason = create(:return_reason, store: empire_store, name: 'Wrong size')
      post "/api/v3/store/orders/#{order.prefixed_id}/returns",
           params: { items: [{ fulfillment_item_id: unit_id, quantity: 1 }], reason_id: reason.prefixed_id }.to_json,
           headers: store_headers(buyer)
      expect_status!(201)
      expect(Spree::Return.count).to eq(1)
      expect(body_json.fetch('number')).to be_present
    end

    it "answers 404 for another customer's order rather than leaking its units" do
      get "/api/v3/store/empire/orders/#{order.prefixed_id}/fulfillment_items", headers: store_headers(stranger)
      expect_status!(404)
    end

    it 'is refused to a guest holding the order token, and says so with authentication_required' do
      # Empire's store namespace requires a customer JWT (BaseController), unlike
      # Spree's own guest-token order reads. The seam deliberately keeps that
      # stricter posture: it resolves the order under the customer's identity
      # and never consults the guest token, so this pins the refusal rather than
      # documenting a token path this endpoint does not have.
      guest_order = create(:completed_order_with_totals, store: empire_store, customer: nil, currency: 'AFN').tap(&:reload)
      expect(guest_order.token).to be_present

      get "/api/v3/store/empire/orders/#{guest_order.prefixed_id}/fulfillment_items",
          headers: { 'X-Spree-Api-Key' => publishable_key.token, 'X-Spree-Token' => guest_order.token }
      expect_status!(401)
      expect(body_json.dig('error', 'code')).to eq('authentication_required')
    end

    it 'ignores the guest token for a signed-in caller, so a leaked token cannot widen a JWT' do
      # The native scope filters by customer whenever a JWT is present. If this
      # endpoint OR-ed ownership and token instead, a buyer holding somebody
      # else's token could read that order.
      guest_order = create(:completed_order_with_totals, store: empire_store, customer: nil, currency: 'AFN').tap(&:reload)
      expect(guest_order.token).to be_present
      headers = store_headers(stranger).merge('X-Spree-Token' => guest_order.token)

      get "/api/v3/store/empire/orders/#{guest_order.prefixed_id}/fulfillment_items", headers: headers
      expect_status!(404)
    end

    it 'answers 404 for a draft (unplaced) order even for its owner' do
      # Currency matters: the factory defaults to USD, and a store with only AFN
      # in its supported currencies rejects that order before it can be built.
      draft = create(:order_with_line_items, store: empire_store, customer: buyer, currency: 'AFN', completed_at: nil)
      get "/api/v3/store/empire/orders/#{draft.prefixed_id}/fulfillment_items", headers: store_headers(buyer)
      expect_status!(404)
    end

    it 'answers 404 for an unknown order id' do
      get '/api/v3/store/empire/orders/or_doesnotexist/fulfillment_items', headers: store_headers(buyer)
      expect_status!(404)
    end

    it 'reduces the returnable quantity by the units a return already claims' do
      # Mirrors Spree::Returns::ReturnableQuantity: units announced on a
      # non-canceled return are no longer offered, so a re-opened return of
      # the same unit can never be accepted on top of an earlier one.
      # The factory states the members it needs but not the return itself, and a
      # return line is invalid without one. `:return` builds its lines from the
      # order's own fulfillment items, so the arithmetic under test is Spree's
      # own, not a hand-built row.
      create(:return, order: order)

      get "/api/v3/store/empire/orders/#{order.prefixed_id}/fulfillment_items", headers: store_headers(buyer)
      expect_status!(200)
      expect(body_json.fetch('data').first['returnable_quantity']).to eq([unit.quantity - 1, 0].max)
    end

    it 'excludes units already received back, so a returned unit is not offered twice' do
      unit.update!(status: 'returned')

      get "/api/v3/store/empire/orders/#{order.prefixed_id}/fulfillment_items", headers: store_headers(buyer)
      expect_status!(200)
      expect(body_json.fetch('data')).to be_empty
    end
  end

  describe 'GET /api/v3/store/empire/post_sale_reasons' do
    it "lists only this store's active reasons" do
      mine = create(:return_reason, store: empire_store, name: 'Wrong size', active: true)
      create(:return_reason, store: empire_store, name: 'Retired reason', active: false)
      claim_reason = create(:claim_reason, store: empire_store, name: 'Arrived damaged', active: true)

      get '/api/v3/store/empire/post_sale_reasons', headers: store_headers(buyer)
      expect_status!(200)

      expect(body_json.dig('data', 'returns')).to eq([{ 'id' => mine.prefixed_id, 'name' => 'Wrong size' }])
      expect(body_json.dig('data', 'claims')).to eq([{ 'id' => claim_reason.prefixed_id, 'name' => 'Arrived damaged' }])
    end

    it "never returns another store's vocabulary" do
      other = create(:store)
      create(:return_reason, store: other, name: 'Other store reason', active: true)

      get '/api/v3/store/empire/post_sale_reasons', headers: store_headers(buyer)
      expect_status!(200)
      expect(body_json.dig('data', 'returns')).to be_empty
      expect(body_json.dig('data', 'claims')).to be_empty
    end
  end

  describe 'the write path stays native' do
    it 'adds no Empire endpoint that opens or moves a return' do
      expect do
        Rails.application.routes.recognize_path('/api/v3/store/empire/orders/or_1/returns', method: :post)
      end.to raise_error(ActionController::RoutingError)
      expect do
        Rails.application.routes.recognize_path('/api/v3/store/empire/returns/ret_1/approve', method: :patch)
      end.to raise_error(ActionController::RoutingError)
    end
  end
end
