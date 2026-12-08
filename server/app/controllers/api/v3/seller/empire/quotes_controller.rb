# frozen_string_literal: true

module Api
  module V3
    module Seller
      module Empire
        class QuotesController < Spree::Api::V3::Seller::BaseController
          include ::Empire::Pagination

          scoped_resource :quotes

          def index
            scope = ::Empire::Quote.where(seller: current_seller).includes(:seller, :rfq).order(created_at: :desc)
            quotes, meta = paginate_collection(scope)

            render json: { data: quotes.map { |quote| ::Empire::QuoteSerializer.call(quote) }, meta: meta }
          end

          def create
            quote = nil
            ActiveRecord::Base.transaction do
              # Lock the parent before validating the quote. Several sellers may
              # quote the same open RFQ, but acceptance closes it atomically.
              rfq = ::Empire::Rfq.where(store: current_store).where(status: %i[open quoted]).
                    where(seller_id: [nil, current_seller.id]).lock.find(params[:rfq_id])
              if rfq.expired?
                return render_error(code: 'quote_unavailable', message: I18n.t('empire.quote_unavailable'), status: :unprocessable_content)
              end

              quote = ::Empire::Quote.create!(rfq: rfq, seller: current_seller, currency: rfq.currency,
                                              amount: params[:amount], notes: params[:notes])
              rfq.update!(status: :quoted) if rfq.open?
            end
            render json: ::Empire::QuoteSerializer.call(quote), status: :created
          rescue ActiveRecord::RecordInvalid => e
            render_validation_error(e.record.errors)
          rescue ActiveRecord::RecordNotUnique
            render_error(code: 'quote_unavailable', message: I18n.t('empire.quote_unavailable'), status: :unprocessable_content)
          end
        end
      end
    end
  end
end
