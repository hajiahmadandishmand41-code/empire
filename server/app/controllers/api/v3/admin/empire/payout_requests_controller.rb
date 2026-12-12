# frozen_string_literal: true

module Api
  module V3
    module Admin
      module Empire
        # Staff review of seller payout requests.
        #
        # Approving names a figure. `expected_amount` is what the native sweep
        # would claim for that seller in that currency right now, computed for
        # the whole page in one query per currency so a reviewer reading twenty
        # requests does not pay twenty sums. The reviewer confirms it with
        # `amount` on approve; a mismatch is refused by the service rather than
        # sent, because the one thing this screen must never do is pay a figure
        # nobody read.
        class PayoutRequestsController < BaseController
          scoped_resource :payout_requests
          before_action :require_current_user!, only: %i[approve reject]

          def index
            scope = scoped_requests.includes(:payout, :reviewed_by, seller: :store).order(created_at: :desc)
            requests, meta = paginate_collection(scope)
            expected = expected_amounts(requests)

            render json: {
              data: requests.map do |request|
                ::Empire::PayoutRequestSerializer.call(
                  request, admin: true,
                           expected_amount: expected.dig(request.seller_id, request.currency)
                )
              end,
              meta: meta
            }
          end

          def approve
            review(approve: true)
          end

          def reject
            review(approve: false)
          end

          private

          def scoped_requests
            ::Empire::PayoutRequest.joins(:seller).where(spree_sellers: { store_id: current_store.id })
          end

          def review(approve:)
            request = scoped_requests.find(params[:id])
            result = ::Empire::ReviewPayoutRequest.call(request: request, reviewer: current_user,
                                                        approve: approve, reason: params[:reason],
                                                        expected_amount: params[:amount])
            if result.success?
              render json: ::Empire::PayoutRequestSerializer.call(
                result.request, admin: true, expected_amount: result.request.payout&.amount
              )
            else
              render_error(code: result.error_code, message: result.error, status: :unprocessable_content)
            end
          end

          # @return [Hash{Integer => Hash{String => BigDecimal}}] seller id →
          #   currency → what the sweep would claim. One grouped query per
          #   currency on the page, never one per row.
          def expected_amounts(requests)
            requests.group_by(&:currency).each_with_object({}) do |(currency, rows), result|
              amounts = Spree::SellerTransfer.unsettled.settling_in(currency).
                        where(seller_id: rows.map(&:seller_id).uniq).
                        group(:seller_id).sum(:settled_amount)

              rows.each do |request|
                amount = amounts.fetch(request.seller_id, 0).to_d
                (result[request.seller_id] ||= {})[currency] = amount.negative? ? 0.to_d : amount
              end
            end
          end
        end
      end
    end
  end
end
