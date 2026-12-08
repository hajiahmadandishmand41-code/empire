# frozen_string_literal: true

module Api
  module V3
    module Store
      module Empire
        # The store's own reason vocabularies for returns and claims.
        #
        # Spree 6.0.4 keeps these per store (`Spree::ReturnReason`,
        # `Spree::ClaimReason`) and lets a return or claim name one, but only
        # exposes them through the Admin and Seller APIs — the Store API has
        # no route that lists them. Without that list a buyer-facing form can
        # only send `reason_id: nil`, so the reason a customer actually gave is
        # never recorded. This endpoint publishes the operator's active
        # vocabulary, read-only, for the store the publishable key selects.
        class PostSaleReasonsController < BaseController
          # GET /api/v3/store/empire/post_sale_reasons
          def index
            render json: {
              data: {
                returns: serialize(current_store.return_reasons.active),
                claims: serialize(current_store.claim_reasons.active)
              }
            }
          end

          private

          # Reasons are store-owned names, not translated resources: in Spree
          # 6.0.4 `Spree::NamedType` is a plain `name` column with no Mobility
          # translations, so the stored name is the label — this endpoint
          # invents none and shows the operator's own words.
          def serialize(scope)
            scope.map { |reason| { id: reason.prefixed_id, name: reason.name } }
          end
        end
      end
    end
  end
end
