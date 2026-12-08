# frozen_string_literal: true

module Api
  module V3
    module Store
      module Empire
        # Which shipped units of one of the caller's own orders can still be
        # returned or claimed, and under which id.
        #
        # The native Store API deliberately withholds `fulfillment_item_id`:
        # its `Fulfillment` serializer publishes a manifest of line items, but
        # `POST /store/orders/:id/returns` and `.../claims` both require a
        # `fulfillment_item_id`, and only the Admin and Seller APIs serialize
        # one. A storefront buyer therefore cannot address the unit they want
        # to send back. This read publishes exactly that id, scoped to orders
        # the storefront access policy says the caller may read — and nothing
        # else. It writes nothing: opening the return or the claim is Spree's
        # own workflow, reached through Spree's own endpoints.
        class OrderFulfillmentItemsController < BaseController
          # GET /api/v3/store/empire/orders/:order_id/fulfillment_items
          def index
            order = readable_order(params[:order_id])

            render json: {
              data: items_for(order).map { |item| serialize(item) },
              meta: { order_id: order.prefixed_id, currency: order.currency }
            }
          end

          private

          # Resolved through Spree's storefront access policy, asked the same way
          # Spree's own `Store::Orders::ReturnsController` asks it: a `scope`
          # narrowed by the caller, not a per-record `readable?`.
          #
          # `require_authentication!` in BaseController guarantees a customer
          # JWT, so the scope's customer branch is the only one this endpoint can
          # take and the guest token is deliberately not forwarded: a JWT caller
          # sees their own orders whether or not they also hold a token. That is
          # the stricter reading of the native behaviour — a signed-in buyer
          # presenting somebody else's leaked token still cannot read that order.
          def readable_order(id)
            storefront_access_policy.
              scope(current_store.orders.complete).
              find_by_prefix_id!(id)
          end

          def items_for(order)
            Spree::FulfillmentItem.
              where(order_id: order.id).
              where.not(status: 'returned').
              includes(:variant, :line_item, :fulfillment).
              order(:created_at, :id)
          end

          def serialize(item)
            {
              id: item.prefixed_id,
              line_item_id: item.line_item&.prefixed_id,
              variant_id: item.variant&.prefixed_id,
              fulfillment_id: item.fulfillment&.prefixed_id,
              name: item.variant&.product&.name,
              options_text: item.variant&.options_text,
              quantity: item.quantity,
              returnable_quantity: returnable_quantity(item)
            }
          end

          # Mirrors Spree::Returns::ReturnableQuantity: a return and an
          # exchange both take units off the customer, so each counts the
          # other, and canceled requests release what they held.
          def returnable_quantity(item)
            returned = Spree::ReturnLineItem.joins(:return).
                       where(fulfillment_item_id: item.id).
                       where.not(spree_returns: { status: 'canceled' }).sum(:quantity)
            exchanged = Spree::ExchangeLineItem.joins(:exchange).
                        where(fulfillment_item_id: item.id).
                        where.not(spree_exchanges: { status: 'canceled' }).sum(:quantity)

            [item.quantity.to_i - returned.to_i - exchanged.to_i, 0].max
          end
        end
      end
    end
  end
end
