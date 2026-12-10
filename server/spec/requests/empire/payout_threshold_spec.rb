# frozen_string_literal: true

require 'rails_helper'

# The seller's minimum payout is the figure the native sweep checks before it
# releases anything. This spec pins the same rule one step earlier: a request
# for review is refused while the balance is still under that floor, and
# accepted once it is over.
RSpec.describe 'Empire payout request threshold', type: :request do
  let(:seller) { create(:seller, :approved, store: empire_store) }
  let(:seller_user) { create(:admin_user, :without_admin_role).tap { |user| seller.add_user(user) } }

  def earn(amount)
    create(:seller_transfer, seller: seller, store: empire_store, currency: 'AFN', amount: amount, status: 'completed',
                             order: create(:completed_order_with_totals, store: empire_store, seller: seller, currency: 'AFN'))
  end

  def request_settlement
    post '/api/v3/seller/empire/payout_requests', params: { note: 'Monthly settlement' }.to_json,
                                                  headers: seller_headers(seller_user, seller)
  end

  it 'refuses a request under the minimum and quotes the figure' do
    seller.update!(minimum_payout_amount: '5000.00')
    earn('1080.00')

    request_settlement

    expect_status!(422)
    expect(body_json.dig('error', 'code')).to eq('below_minimum_payout')
    # The figure is quoted the way the store prints money — resolved in the
    # store's own locale, which prints Persian digits and the Afghani sign — so
    # the assertion normalises the digits and separators instead of pinning one
    # locale's spelling.
    message = body_json.dig('error', 'message').tr('۰۱۲۳۴۵۶۷۸۹٬٫', '0123456789,.')
    expect(message.delete(',')).to include('5000')
    expect(Empire::PayoutRequest.count).to eq(0)
  end

  it 'accepts the same balance once the minimum has been reached' do
    seller.update!(minimum_payout_amount: '500.00')
    earn('1080.00')

    request_settlement

    expect_status!(201)
    expect(body_json['status']).to eq('requested')
    expect(Empire::PayoutRequest.count).to eq(1)
  end
end
