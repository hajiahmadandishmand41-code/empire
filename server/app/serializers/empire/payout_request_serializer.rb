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
          reviewed_at: request.reviewed_at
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
