# frozen_string_literal: true

module Empire
  class RfqSerializer
    def self.call(rfq, admin_summary: false, quotes: false)
      if admin_summary
        return {
          id: rfq.id,
          title: rfq.title,
          customer_id: rfq.customer.prefixed_id,
          company_id: rfq.company&.prefixed_id,
          status: rfq.status,
          currency: rfq.currency,
          requested_quantity: rfq.requested_quantity,
          created_at: rfq.created_at
        }
      end

      data = {
        id: rfq.id,
        title: rfq.title,
        description: rfq.description,
        status: rfq.status,
        requested_quantity: rfq.requested_quantity,
        currency: rfq.currency,
        budget_min: rfq.budget_min&.to_s,
        budget_max: rfq.budget_max&.to_s,
        company_id: rfq.company&.prefixed_id,
        variant_id: rfq.variant&.prefixed_id,
        seller_id: rfq.seller&.prefixed_id,
        expires_at: rfq.expires_at,
        created_at: rfq.created_at
      }
      if quotes
        quote_records = if rfq.association(:quotes).loaded?
                          rfq.quotes.sort_by(&:created_at)
                        else
                          rfq.quotes.order(:created_at)
                        end
        data[:quotes] = quote_records.map { |quote| QuoteSerializer.call(quote) }
      end
      data
    end
  end
end
