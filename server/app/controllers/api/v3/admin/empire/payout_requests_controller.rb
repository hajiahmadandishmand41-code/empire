# frozen_string_literal: true

module Api
  module V3
    module Admin
      module Empire
        class PayoutRequestsController < BaseController
          scoped_resource :payout_requests
          before_action :require_current_user!, only: %i[approve reject]

          def index
            scope = scoped_requests.includes(:seller, :payout, :reviewed_by).order(created_at: :desc)
            requests, meta = paginate_collection(scope)

            render json: { data: requests.map { |request| ::Empire::PayoutRequestSerializer.call(request, admin: true) }, meta: meta }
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
                                                        approve: approve, reason: params[:reason])
            if result.success?
              render json: ::Empire::PayoutRequestSerializer.call(result.request, admin: true)
            else
              render_error(code: 'payout_review_failed', message: result.error, status: :unprocessable_content)
            end
          end

        end
      end
    end
  end
end
