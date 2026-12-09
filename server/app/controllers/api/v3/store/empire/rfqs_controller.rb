# frozen_string_literal: true

module Api
  module V3
    module Store
      module Empire
        class RfqsController < BaseController
          def index
            scope = visible.includes(:company, :variant, :seller, quotes: :seller)
            rfqs, meta = paginate_collection(scope)

            render json: { data: rfqs.map { |rfq| ::Empire::RfqSerializer.call(rfq) }, meta: meta }
          end

          def show
            rfq = visible.includes(:company, :variant, :seller, quotes: :seller).find(params[:id])
            render json: ::Empire::RfqSerializer.call(rfq, quotes: true)
          end

          def create
            rfq = ::Empire::Rfq.new(rfq_params.merge(store: current_store, customer: current_user,
                                                     currency: current_store.default_currency))
            assign_reference(rfq, :company, current_store.companies)
            assign_reference(rfq, :seller, current_store.sellers)
            assign_reference(rfq, :variant, Spree::Variant.joins(:product).where(spree_products: { store_id: current_store.id }))
            if rfq.save
              render json: ::Empire::RfqSerializer.call(rfq), status: :created
            else
              render_validation_error(rfq.errors)
            end
          end

          def accept
            rfq = visible.includes(:company, :variant, :seller, quotes: :seller).find(params[:id])
            quote = rfq.quotes.find(params[:quote_id])
            ::Empire::AcceptQuote.call(rfq: rfq, quote: quote)
            refreshed_rfq = visible.includes(:company, :variant, :seller, quotes: :seller).find(params[:id])
            render json: ::Empire::RfqSerializer.call(refreshed_rfq, quotes: true)
          rescue ActiveRecord::RecordInvalid => e
            render_error(code: 'quote_unavailable', message: e.message, status: :unprocessable_content)
          end

          private

          def visible
            standing = current_user.company_standing(store: current_store).select(:id)
            ::Empire::Rfq.where(store: current_store).where(customer: current_user).
              or(::Empire::Rfq.where(store: current_store).where(company_id: standing)).order(created_at: :desc)
          end

          def assign_reference(rfq, name, scope)
            value = params["#{name}_id"].presence || params[name].presence
            return if value.blank?

            rfq.public_send("#{name}=", scope.find_by_prefix_id!(value))
          end

          def rfq_params
            params.permit(:title, :description, :requested_quantity, :budget_min, :budget_max, :expires_at)
          end
        end
      end
    end
  end
end
