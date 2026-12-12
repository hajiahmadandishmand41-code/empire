# frozen_string_literal: true

module Api
  module V3
    module Store
      module Empire
        # A public application for a merchant account.
        #
        # Creates a pending native Spree seller and a seller-only team
        # membership. No store staff role, approval, or payout is granted.
        #
        # Everything the form collects is persisted. `Spree::Seller` has columns
        # for the shop name, legal name, registration number, contact email and
        # an `about` body; a shop's contact number, street address, city and the
        # owner's name have no column in 6.0.4, so they are kept on the seller's
        # own `metadata` — the operator reads them in the seller's profile and
        # nothing has to be invented in the schema. A dropped field is worse
        # than an absent one: the applicant would believe it was received.
        class SellerApplicationsController < BaseController
          skip_before_action :require_authentication!, only: :create
          allow_guest_storefront_access!
          rate_limit to: 5, within: 1.hour, store: Rails.cache, only: :create,
                     name: 'empire-seller-application', with: -> { render_rate_limited(limit: 5) }

          # The form's own list, verbatim. `categories` arrives as an indexed
          # array (`categories[]=…`), which Rails only permits when declared.
          PERMITTED = %i[email password password_confirmation shop_name name legal_name
                         registration_number phone address city description].freeze

          # POST /api/v3/store/empire/seller_applications
          def create
            attributes = params.permit(*PERMITTED, categories: [])
            if attributes[:password].to_s.length < 8 || attributes[:shop_name].to_s.strip.blank?
              return render_error(code: 'validation_error', message: I18n.t('empire.application_invalid'), status: :unprocessable_content)
            end

            user = nil
            seller = nil
            ActiveRecord::Base.transaction do
              user = Spree.admin_user_class.create!(email: attributes[:email].to_s.strip.downcase,
                                                    password: attributes[:password],
                                                    password_confirmation: attributes[:password_confirmation],
                                                    first_name: attributes[:shop_name].to_s.strip, last_name: 'Empire')
              result = Spree.seller_create_workflow.call(store: current_store, attributes: seller_attributes(attributes, user))
              raise ActiveRecord::Rollback unless result.success?

              seller = result.value
              seller.add_user(user)
            end
            if seller.nil?
              return render_error(code: 'validation_error', message: I18n.t('empire.application_invalid'),
                                  status: :unprocessable_content)
            end

            render json: { id: seller.prefixed_id, status: seller.status, seller_panel: '/sellers' }, status: :created
          rescue ActiveRecord::RecordInvalid
            render_error(code: 'validation_error', message: I18n.t('empire.application_invalid'), status: :unprocessable_content)
          end

          private

          def seller_attributes(attributes, user)
            seller = {
              name: attributes[:shop_name].to_s.strip,
              contact_email: user.email,
              registration_number: attributes[:registration_number].to_s.presence,
              legal_name: attributes[:legal_name].to_s.presence,
              about: attributes[:description].to_s.strip.presence
            }.compact

            details = application_details(attributes)
            seller[:metadata] = { 'empire_application' => details } if details.any?
            seller
          end

          # Only what was actually sent, so an empty form field never writes an
          # empty string into the seller's metadata.
          def application_details(attributes)
            details = {
              'owner_name' => attributes[:name],
              'phone' => attributes[:phone],
              'address' => attributes[:address],
              'city' => attributes[:city]
            }.transform_values { |value| value.to_s.strip.presence }.compact

            categories = Array(attributes[:categories]).map { |value| value.to_s.strip }.reject(&:blank?).uniq.first(20)
            details['category_ids'] = categories if categories.any?
            details
          end
        end
      end
    end
  end
end
