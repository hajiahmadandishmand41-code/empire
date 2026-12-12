# frozen_string_literal: true

module Empire
  # A request for review, not money and not a ledger entry. Only the native
  # Spree payout sweep may claim seller transfers and create a SellerPayout.
  class PayoutRequest < ApplicationRecord
    self.table_name = 'empire_payout_requests'

    belongs_to :seller, class_name: 'Spree::Seller'
    belongs_to :payout, class_name: 'Spree::SellerPayout', optional: true
    belongs_to :reviewed_by, class_name: 'Spree::AdminUser', optional: true
    belongs_to :first_approved_by, class_name: 'Spree::AdminUser', optional: true

    # `awaiting_second_approval` exists only for payouts at or above
    # `Empire.dual_approval_threshold`: the first administrator's signature is
    # recorded and nothing is sent until a second, different one agrees.
    enum :status, { requested: 0, approved: 1, rejected: 2, awaiting_second_approval: 3 }, default: :requested

    validates :currency, presence: true
    validates :note, length: { maximum: 1000 }
    validate :seller_is_payable, on: :create
    validate :no_other_open_request, on: :create

    # Still open means still needs a decision — the two states a seller should
    # not be able to duplicate. The database only guards `requested`, so this
    # covers the window where a request is waiting for its second signature.
    def self.open_statuses
      %i[requested awaiting_second_approval]
    end

    private

    def seller_is_payable
      return if seller&.approved? && seller.payouts_enabled?

      errors.add(:seller, :invalid)
    end

    def no_other_open_request
      return if seller_id.blank? || currency.blank?
      return unless self.class.where(seller_id: seller_id, currency: currency, status: self.class.open_statuses).exists?

      errors.add(:base, :taken)
    end
  end
end
