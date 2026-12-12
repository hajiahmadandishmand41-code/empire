Rails.application.routes.draw do
  # Empire's own API controllers live in the host app (Api::V3::*), not under
  # the Spree engine namespace, so they are drawn here rather than inside
  # Spree::Core::Engine.add_routes (which would resolve Spree::Api::V3::*).
  namespace :api, defaults: { format: 'json' } do
    namespace :v3 do
      namespace :store do
        namespace :empire do
          resources :provinces, only: %i[index show]
          resources :seller_applications, only: :create
          # Read-only seams over native Spree post-sale data: the ids the
          # native return/claim endpoints require, and the store's own reason
          # vocabularies. Both write nothing; returns and claims are opened
          # through Spree's own /store/orders/:id/{returns,claims}.
          resources :post_sale_reasons, only: :index
          resources :orders, only: [] do
            resources :fulfillment_items, only: :index, controller: 'order_fulfillment_items'
          end
          resources :rfqs, only: %i[index show create] do
            post 'quotes/:quote_id/accept', action: :accept, on: :member
          end
        end
      end
      namespace :seller do
        namespace :empire do
          # The seller's quotation inbox: the requests they may answer, and the
          # quote they have already sent. Quoting itself is the create action
          # below — there is no second write path for an RFQ.
          resources :rfqs, only: :index
          resources :quotes, only: %i[index create]
          resources :payout_requests, only: %i[index create]
        end
      end
      namespace :admin do
        namespace :empire do
          resources :rfqs, only: :index
          resources :payout_requests, only: :index do
            patch :approve, on: :member
            patch :reject, on: :member
          end
        end
      end
    end
  end

  root to: redirect(status: 302) { Spree::Config.dashboard_url.presence || '/dashboard' }
  mount Spree::Core::Engine, at: '/'
  if Rails.env.local? || (ENV['MISSION_CONTROL_USER'].present? && ENV['MISSION_CONTROL_PASSWORD'].present?)
    mount MissionControl::Jobs::Engine, at: '/jobs'
  end
  get 'up' => 'rails/health#show', as: :rails_health_check
end
