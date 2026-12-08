# frozen_string_literal: true

require 'rails_helper'

# The only HTTP surfaces in this application that can ask for an image
# transformation are Active Storage's four representation routes. All four are
# registered: Rails draws them whenever `ActiveStorage.draw_routes` is true, and
# this app never turns it off (no `active_storage.draw_routes`, no
# `routes_prefix`, no `resolve_model_to_route` in `server/config`).
#
# Which of them production actually hands out is a separate fact: Spree's
# `cdn_image` route helper — the one every API serializer and
# `Spree::ImagesHelper` call — points at the *proxy* pair, so the streaming path
# is the real delivery path and redirect is the one used only where
# `ActiveStorage.resolve_model_to_route` applies. Both are exercised below.
#
# Each route is tested for the only two things that matter here: a key this app
# signed runs the real pipeline, and a key it did not sign is refused *before*
# any processing happens.
RSpec.describe 'Active Storage representation URLs', type: :request do
  def signed_variation_key
    # The shape Spree mints from Spree::Config.product_image_variant_sizes.
    ActiveStorage::Variation.encode(format: 'webp', resize_to_fill: [80, 80])
  end

  def forged_variation_key
    # Sealed with a different secret: the shape an attacker needs to run
    # operations or options of their choosing.
    verifier = ActiveSupport::MessageVerifier.new(SecureRandom.hex(64))
    verifier.generate({ resize_to_fill: [1, 1], saver: { quality: 1 } }, purpose: :variation)
  end

  describe 'route table' do
    it 'registers both the redirect and the proxy route for a representation' do
      routes = Rails.application.routes.routes.map { |route| route.name.to_s }

      # Not an assertion about behaviour — a guard so the examples below cannot
      # silently pass against a route that was never drawn.
      expect(routes).to include('rails_blob_representation', 'rails_blob_representation_proxy')
      expect(ActiveStorage.draw_routes).to be(true)
      expect(ActiveStorage.routes_prefix).to eq('/rails/active_storage')
    end
  end

  describe 'redirect route' do
    it 'renders a signed derivative through libvips' do
      blob = create(:media).attachment.blob
      key = signed_variation_key

      get "/rails/active_storage/representations/redirect/#{blob.signed_id}/#{key}/x.webp"

      # Processes on demand, then redirects to the service URL: a 302 means
      # libvips actually produced the derivative.
      expect(response).to have_http_status(:redirect)
      expect(ActiveStorage::Variation.wrap(key).transformations).to eq(
        format: 'webp', resize_to_fill: [80, 80]
      )
    end

    it 'refuses a variation key the app did not sign' do
      blob = create(:media).attachment.blob

      get "/rails/active_storage/representations/redirect/#{blob.signed_id}/#{forged_variation_key}/x.webp"
      expect(response).to have_http_status(:not_found)

      get "/rails/active_storage/representations/redirect/#{blob.signed_id}/not-a-key/x.webp"
      expect(response).to have_http_status(:not_found)
    end
  end

  describe 'proxy route' do
    # This is the path production serves: `cdn_image` resolves a variant and a
    # blob through `rails_blob_representation_proxy`, so these two examples
    # cover the URLs real clients receive.
    it 'streams a signed derivative in the requested format' do
      blob = create(:media).attachment.blob
      key = signed_variation_key

      get "/rails/active_storage/representations/proxy/#{blob.signed_id}/#{key}/x.webp"

      expect(response).to have_http_status(:ok)
      # The bytes are the derivative, not the original: the variation's format
      # decides the content type that comes back.
      expect(response.media_type).to eq('image/webp')
      expect(response.body).not_to be_empty
      expect(response.body).not_to eq(blob.download)
    end

    it 'refuses a variation key the app did not sign' do
      blob = create(:media).attachment.blob

      get "/rails/active_storage/representations/proxy/#{blob.signed_id}/#{forged_variation_key}/x.webp"
      expect(response).to have_http_status(:not_found)

      get "/rails/active_storage/representations/proxy/#{blob.signed_id}/not-a-key/x.webp"
      expect(response).to have_http_status(:not_found)
    end

    it 'refuses a blob id the app did not sign' do
      # The other half of the pair: a valid variation key with a forged blob id.
      key = signed_variation_key
      forged_blob_id = ActiveSupport::MessageVerifier.new(SecureRandom.hex(64))
                                                    .generate(1_234_567, purpose: :blob_id)

      get "/rails/active_storage/representations/proxy/#{forged_blob_id}/#{key}/x.webp"
      expect(response).to have_http_status(:not_found)
    end
  end
end
