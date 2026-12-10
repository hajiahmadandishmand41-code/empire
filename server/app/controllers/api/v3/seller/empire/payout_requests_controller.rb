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

          # A request is only worth opening when the sweep would actually pay
          # it. The seller's minimum payout is Spree's own floor — the figure
          # `Spree.seller_payout_sweep_workflow` checks before it sends anything
          # — so asking for review below it produces a request that can only be
          # refused later, after a human has looked at it. Refusing it here, by
          # name and with the minimum quoted, is the same rule stated earlier.
          def create
            currency = current_store.default_currency
            payable = current_seller.balances.select { |balance| balance.currency == currency }.sum { |balance| balance.balance.to_d }

            unless current_seller.approved? && payable.positive?
              return render_error(code: 'no_payable_balance', message: I18n.t('empire.no_payable_balance'), status: :unprocessable_content)
            end

            minimum = current_seller.resolved_minimum_payout_amount.to_d
            if minimum.positive? && payable < minimum
              return render_error(code: 'below_minimum_payout',
                                  message: I18n.t('empire.below_minimum_payout',
                                                  amount: Spree::Money.new(minimum, currency: currency).to_s),
                                  status: :unprocessable_content)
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
