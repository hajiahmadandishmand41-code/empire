# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Empire::ReviewPayoutRequest, type: :service do
  let(:store) do
    (Spree::Store.default || create(:store, default: true)).tap do |record|
      record.update!(name: 'Empire', default_currency: 'AFN', supported_currencies: 'AFN',
                     default_locale: 'fa', supported_locales: 'en,fa', default_country_code: 'AF')
    end
  end
  let(:seller) { create(:seller, :approved, store: store) }
  let(:reviewer) { create(:admin_user) }
  let(:request) { create(:empire_payout_request, seller: seller, currency: 'AFN') }

  def earn(amount)
    create(:seller_transfer, seller: seller, store: store, currency: 'AFN', amount: amount, status: 'completed',
                             order: create(:completed_order_with_totals, store: store, seller: seller, currency: 'AFN'))
  end

  it 'requires a staff reviewer, never a customer or seller principal' do
    expect do
      described_class.call(request: request, reviewer: create(:customer), approve: true, expected_amount: '0')
    end.to raise_error(ArgumentError)
  end

  it 'approves through the native sweep and links the resulting pending payout' do
    transfer = earn('1080.00')
    result = described_class.call(request: request, reviewer: reviewer, approve: true, expected_amount: '1080.00')
    expect(result).to be_success
    expect(request.reload).to be_approved
    expect(request.reviewed_by).to eq(reviewer)
    expect(request.payout).to be_a(Spree::SellerPayout)
    expect(request.payout.amount).to eq(BigDecimal('1080.00'))
    expect(request.payout.status).to eq('pending')
    expect(transfer.reload.payout).to eq(request.payout)
    expect(seller.balance('AFN')).to eq(BigDecimal('1080.00')) # not paid until staff completes the payout
  end

  it 'refuses to approve without the figure being confirmed' do
    earn('1080.00')
    result = described_class.call(request: request, reviewer: reviewer, approve: true)

    expect(result).not_to be_success
    expect(result.error_code).to eq('amount_confirmation_required')
    expect(request.reload).to be_requested
    expect(Spree::SellerPayout.count).to eq(0)
  end

  it 'refuses a stale figure rather than sending it' do
    earn('1080.00')
    result = described_class.call(request: request, reviewer: reviewer, approve: true, expected_amount: '1000.00')

    expect(result).not_to be_success
    expect(result.error_code).to eq('amount_changed')
    expect(request.reload).to be_requested
    expect(request.payout).to be_nil
    expect(Spree::SellerPayout.count).to eq(0)
    expect(Spree::SellerTransfer.where(payout_id: nil).count).to eq(1)
  end

  it 'confirms only what the sweep would still claim' do
    earn('500.00')
    first = Spree.seller_payout_sweep_workflow.call(seller: seller, currency: 'AFN')
    expect(first).to be_success
    expect(first.value).to be_a(Spree::SellerPayout)
    earn('1080.00')

    # The first settlement already claimed its 500, so approving names the 1080
    # that is still unsettled — not the balance, which still reports both.
    expect(described_class.payable_amount(seller, 'AFN')).to eq(BigDecimal('1080.00'))

    result = described_class.call(request: request, reviewer: reviewer, approve: true, expected_amount: '1080.0')
    expect(result).to be_success
    expect(request.reload.payout.amount).to eq(BigDecimal('1080.00'))
  end

  it 'does not approve when there is nothing payable' do
    result = described_class.call(request: request, reviewer: reviewer, approve: true, expected_amount: '0')
    expect(result).not_to be_success
    expect(result.error_code).to eq('no_payable_balance')
    expect(request.reload).to be_requested
    expect(Spree::SellerPayout.count).to eq(0)
  end

  it 'records a rejection and refuses a second review' do
    result = described_class.call(request: request, reviewer: reviewer, approve: false, reason: 'Bank details need correction')
    expect(result).to be_success
    expect(request.reload).to be_rejected
    expect(request.rejection_reason).to eq('Bank details need correction')
    again = described_class.call(request: request, reviewer: reviewer, approve: true, expected_amount: '0')
    expect(again).not_to be_success
    expect(again.error_code).to eq('request_already_reviewed')
    expect(request.reload).to be_rejected
  end
end
