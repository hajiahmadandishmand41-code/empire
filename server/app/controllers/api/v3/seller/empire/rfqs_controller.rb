# frozen_string_literal: true

module Api
  module V3
    module Seller
      module Empire
        # The seller's quotation inbox: the requests this seller may answer,
        # carrying the quote already sent for any of them.
        #
        # Visibility is the read half of `Empire::Quote#seller_may_quote` — a
        # request addressed to this seller, or one addressed to nobody, which is
        # open to every approved seller in the store. A request addressed to
        # another seller never appears here, which is what keeps one merchant's
        # pipeline out of another's, and the scope comes from the seller rather
        # than the request so a forged header can only ever narrow it.
        class RfqsController < Spree::Api::V3::Seller::BaseController
          include ::Empire::Pagination

          scoped_resource :rfqs

          def index
            scope = inbox.includes(:company, :variant, quotes: :seller).order(created_at: :desc)
            rfqs, meta = paginate_collection(scope)

            render json: {
              data: rfqs.map { |rfq| ::Empire::SellerRfqSerializer.call(rfq, seller: current_seller) },
              meta: meta
            }
          end

          private

          # Only statuses a quote may still answer: an accepted or closed
          # request is history, and reading it back adds nothing an inbox can
          # act on. Expired requests stay visible — `expired` in the payload is
          # what tells the panel to disable the form rather than hide the row.
          def inbox
            ::Empire::Rfq.
              where(store: current_store).
              where(seller_id: [nil, current_seller.id]).
              where(status: %i[open quoted])
          end
        end
      end
    end
  end
end
