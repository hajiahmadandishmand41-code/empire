# frozen_string_literal: true

module Empire
  class PayoutRequestSerializer
    def self.call(request, admin: false)
      if admin
        {
          id: request.id,
          seller_id: request.seller.prefixed_id,
          status: request.status,
          currency: request.currency,
          payout_id: request.payout&.prefixed_id,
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
