# frozen_string_literal: true

module Empire
  # One request as the seller answering it sees it.
  #
  # Deliberately not `Empire::RfqSerializer` with a flag: the buyer's identity
  # and their company's records are not a seller's business — the request's
  # title, quantity, budget and the company's *name* are what a wholesale price
  # is quoted against. Nothing here writes, and the quote block is this
  # seller's own quote, never another merchant's.
  class SellerRfqSerializer
    def self.call(rfq, seller:)
      quote = quote_for(rfq, seller)

      {
        id: rfq.id,
        title: rfq.title,
        description: rfq.description,
        status: rfq.status,
        requested_quantity: rfq.requested_quantity,
        currency: rfq.currency,
        budget_min: rfq.budget_min&.to_s,
        budget_max: rfq.budget_max&.to_s,
        company_name: rfq.company&.name,
        variant_id: rfq.variant&.prefixed_id,
        expires_at: rfq.expires_at,
        expired: rfq.expired?,
        created_at: rfq.created_at,
        quote: quote && QuoteSerializer.call(quote)
      }
    end

    # Read off the preloaded association when there is one, so a page of
    # requests costs one query for its quotes rather than one per row.
    def self.quote_for(rfq, seller)
      if rfq.association(:quotes).loaded?
        rfq.quotes.find { |candidate| candidate.seller_id == seller.id }
      else
        rfq.quotes.find_by(seller_id: seller.id)
      end
    end
    private_class_method :quote_for
  end
end
