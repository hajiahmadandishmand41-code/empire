# frozen_string_literal: true

module Api
  module V3
    module Store
      module Empire
        class ProvincesController < BaseController
          skip_before_action :require_authentication!, only: %i[index show]
          allow_guest_storefront_access!

          def index
            scope = ::Empire::Province.active.order(:code).includes(districts: -> { ::Empire::District.active.order(:name) })
            provinces, meta = paginate_collection(scope)

            render json: { data: provinces.map { |province| ::Empire::ProvinceSerializer.call(province) }, meta: meta,
                           translations: { 'ps-AF' => 'draft' } }
          end

          def show
            province = ::Empire::Province.active.includes(districts: -> { ::Empire::District.active.order(:name) }).find(params[:id])
            render json: ::Empire::ProvinceSerializer.call(province)
          end

        end
      end
    end
  end
end
