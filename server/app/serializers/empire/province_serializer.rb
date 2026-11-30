# frozen_string_literal: true

module Empire
  class ProvinceSerializer
    def self.call(province)
      districts = if province.association(:districts).loaded?
                    province.districts.select(&:active?).sort_by(&:name)
                  else
                    province.districts.active.order(:name).to_a
                  end

      {
        id: province.id,
        code: province.code,
        name: province.localized_name,
        name_dari: province.name,
        name_english: province.name_en,
        translation_status: { 'ps-AF' => 'draft' },
        districts: districts.map do |district|
          {
            id: district.id,
            name: district.localized_name,
            name_dari: district.name,
            name_english: district.name_en
          }
        end
      }
    end
  end
end
