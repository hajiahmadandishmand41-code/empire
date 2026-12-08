# frozen_string_literal: true

require 'rails_helper'

# There are exactly THREE representation routes, as drawn by
# `activestorage/config/routes.rb` in Rails 8.1.4.1:
#
#   /representations/redirect/:signed_blob_id/:variation_key/*filename  -> redirect#show
#   /representations/proxy/:signed_blob_id/:variation_key/*filename     -> proxy#show
#   /representations/:signed_blob_id/:variation_key/*filename           -> redirect#show
#
# The third has no prefix and is not a separate controller: Rails points it at
# the same `ActiveStorage::Representations::RedirectController#show`. It is
# covered below in its own right, because a URL a client can type is a surface
# worth testing even when it shares a controller with another one.
#
# All three are registered: Rails draws them whenever `ActiveStorage.draw_routes`
# is true, and this app never turns it off (no `active_storage.draw_routes`, no
# `routes_prefix`, no `resolve_model_to_route` in `server/config`).
#
# Which one production hands out is a separate fact: Spree's `cdn_image` route
# helper — the one every API serializer and `Spree::ImagesHelper` call — points
# at the *proxy* route, so proxy is the real delivery path.
#
# Every route is tested for the only two things that matter here: a key this app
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
    it 'registers all three representation routes, with the generic one on redirect' do
      # Not an assertion about behaviour — a guard so the examples below cannot
      # silently pass against a route that was never drawn.
      expect(ActiveStorage.draw_routes).to be(true)
      expect(ActiveStorage.routes_prefix).to eq('/rails/active_storage')

      # Draw the same table Rails draws and keep only representations. This
      # counts real routes rather than trusting a literal, so adding a route in
      # a future Rails is visible here instead of silently uncovered.
      representations = Rails.application.routes.routes.select do |route|
        route.path.spec.to_s.start_with?('/rails/active_storage/representations/')
      end

      expect(representations.size).to eq(3)
      expect(representations.map { |route| route.defaults[:controller] }.uniq).to contain_exactly(
        'active_storage/representations/redirect', 'active_storage/representations/proxy'
      )
      # The unprefixed route resolves to the redirect controller, not a third one.
      generic = representations.find { |route| route.name.nil? }
      expect(generic.defaults[:controller]).to eq('active_storage/representations/redirect')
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
      verifier = ActiveSupport::MessageVerifier.new(SecureRandom.hex(64))
      forged_blob_id = verifier.generate(1_234_567, purpose: :blob_id)

      get "/rails/active_storage/representations/proxy/#{forged_blob_id}/#{key}/x.webp"
      expect(response).to have_http_status(:not_found)
    end
  end

  describe 'generic route (no redirect/proxy prefix)' do
    # `/rails/active_storage/representations/...` is routed to
    # RedirectController#show, so it must behave exactly like the redirect route:
    # a signed key processes and redirects, an unsigned one is refused.
    it 'renders a signed derivative exactly like the redirect route' do
      blob = create(:media).attachment.blob
      key = signed_variation_key

      get "/rails/active_storage/representations/#{blob.signed_id}/#{key}/x.webp"

      expect(response).to have_http_status(:redirect)
      expect(ActiveStorage::Variation.wrap(key).transformations).to eq(
        format: 'webp', resize_to_fill: [80, 80]
      )
    end

    it 'refuses a variation key the app did not sign' do
      blob = create(:media).attachment.blob

      get "/rails/active_storage/representations/#{blob.signed_id}/#{forged_variation_key}/x.webp"
      expect(response).to have_http_status(:not_found)

      get "/rails/active_storage/representations/#{blob.signed_id}/not-a-key/x.webp"
      expect(response).to have_http_status(:not_found)
    end

    it 'refuses a tampered key that is a valid one with its payload altered' do
      blob = create(:media).attachment.blob

      # Take a genuine, signed key and alter the payload while keeping the
      # signature segment: the verifier must reject it, which is the case that
      # proves the signature is checked rather than merely parsed.
      genuine = signed_variation_key
      data, signature = genuine.split('--', 2)
      tampered = "#{data.reverse}--#{signature}"

      get "/rails/active_storage/representations/#{blob.signed_id}/#{tampered}/x.webp"
      expect(response).to have_http_status(:not_found)
    end
  end
end
