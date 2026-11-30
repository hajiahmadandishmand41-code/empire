# frozen_string_literal: true

module Empire
  class QuoteSerializer
    def self.call(quote)
      {
        id: quote.id,
        rfq_id: quote.rfq_id,
        seller_id: quote.seller.prefixed_id,
        amount: quote.amount.to_s,
        currency: quote.currency,
        status: quote.status,
        notes: quote.notes
      }
    end
  end
end
