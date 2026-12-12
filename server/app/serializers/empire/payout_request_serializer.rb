# frozen_string_literal: true

module Empire
  # A payout request as either side sees it.
  #
  # The admin branch carries what a reviewer has to read before approving:
  # whose request it is, the note the seller wrote, and the two figures that
  # matter — `expected_amount`, which is what the native sweep would claim right
  # now, and `payout_amount`, which is what an approved request actually settled.
  # They are passed in rather than summed per row so a page of requests costs
  # one query per currency instead of one per row.
  class PayoutRequestSerializer
    def self.call(request, admin: false, expected_amount: nil)
      if admin
        {
          id: request.id,
          seller_id: request.seller.prefixed_id,
          seller_name: request.seller.name,
          status: request.status,
          currency: request.currency,
          note: request.note,
          rejection_reason: request.rejection_reason,
          expected_amount: (expected_amount || 0).to_d.to_s,
          minimum_payout_amount: request.seller.resolved_minimum_payout_amount.to_s,
          payout_id: request.payout&.prefixed_id,
          payout_amount: request.payout&.amount&.to_s,
          reviewed_by_id: request.reviewed_by&.prefixed_id,
          reviewed_at: request.reviewed_at,
          # The first signature above the dual-approval threshold: who proposed
          # the figure, when, and what it was. Present on a rejected request
          # too, because the proposal is part of the trail either way.
          first_approved_by_id: request.first_approved_by&.prefixed_id,
          first_approved_at: request.first_approved_at,
          first_approved_amount: request.first_approved_amount&.to_s,
          dual_approval_threshold: ::Empire.dual_approval_threshold.to_s
        }
      else
        {
          id: request.id,
          status: request.status,
          currency: request.currency,
          note: request.note,
          payout_id: request.payout&.prefixed_id,
          created_at: request.created_at
        }
      end
    end
  end
end
