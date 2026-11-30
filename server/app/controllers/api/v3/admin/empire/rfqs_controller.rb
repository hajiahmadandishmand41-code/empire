# frozen_string_literal: true

module Api
  module V3
    module Admin
      module Empire
        class RfqsController < BaseController
          scoped_resource :rfqs

          def index
            scope = ::Empire::Rfq.where(store: current_store).includes(:customer, :company).order(created_at: :desc)
            rfqs, meta = paginate_collection(scope)

            render json: { data: rfqs.map { |rfq| ::Empire::RfqSerializer.call(rfq, admin_summary: true) }, meta: meta }
          end
        end
      end
    end
  end
end
