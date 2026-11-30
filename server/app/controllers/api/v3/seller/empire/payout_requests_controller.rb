# frozen_string_literal: true

module Api
  module V3
    module Seller
      module Empire
        class PayoutRequestsController < Spree::Api::V3::Seller::BaseController
          include ::Empire::Pagination

          scoped_resource :payout_requests

          def index
            scope = ::Empire::PayoutRequest.where(seller: current_seller).includes(:seller, :payout, :reviewed_by).order(created_at: :desc)
            requests, meta = paginate_collection(scope)

            render json: { data: requests.map { |request| ::Empire::PayoutRequestSerializer.call(request) }, meta: meta }
          end

          def create
            payable = current_seller.balances.any? { |balance| balance.currency == current_store.default_currency && balance.balance.positive? }
            unless current_seller.approved? && payable
              return render_error(code: 'no_payable_balance', message: I18n.t('empire.no_payable_balance'), status: :unprocessable_content)
            end

            request = ::Empire::PayoutRequest.create!(seller: current_seller, currency: current_store.default_currency,
                                                      note: params[:note].to_s.presence)
            render json: ::Empire::PayoutRequestSerializer.call(request), status: :created
          rescue ActiveRecord::RecordInvalid, ActiveRecord::RecordNotUnique
            render_error(code: 'payout_request_invalid', message: I18n.t('empire.payout_request_invalid'), status: :unprocessable_content)
          end

        end
      end
    end
  end
end
