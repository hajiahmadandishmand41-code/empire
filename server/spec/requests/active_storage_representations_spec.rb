# frozen_string_literal: true

require 'rails_helper'

# The only HTTP surface in this application that can ask for an image
# transformation is Active Storage's representation route. The transformation
# is chosen by a signed `variation_key`, not by the URL's shape, and this file
# proves both halves of that: a key the app minted runs the real pipeline, and a
# key it did not mint is refused before any processing happens.
#
# This is the request-level counterpart to
# spec/models/spree/image_processing_exposure_spec.rb, which covers the
# dispatch and the configured transformations.
RSpec.describe 'Active Storage representation URLs', type: :request do
  it 'renders a signed derivative through libvips' do
    blob = create(:media).attachment.blob
    # A key this app signed, in the same shape Spree mints from
    # Spree::Config.product_image_variant_sizes.
    variation_key = ActiveStorage::Variation.encode(format: 'webp', resize_to_fill: [80, 80])

    get "/rails/active_storage/representations/redirect/#{blob.signed_id}/#{variation_key}/x.webp"

    # The redirect controller processes on demand and redirects to the service
    # URL; a 302 means libvips actually produced the derivative.
    expect(response).to have_http_status(:redirect)
    expect(ActiveStorage::Variation.wrap(variation_key).transformations)
      .to eq(format: 'webp', resize_to_fill: [80, 80])
  end

  it 'refuses a variation key the app did not sign' do
    blob = create(:media).attachment.blob

    # A key sealed with a different secret: the shape an attacker needs to run
    # operations or options of their choosing. It must be rejected before any
    # processing happens.
    forged = ActiveSupport::MessageVerifier.new(SecureRandom.hex(64))
                                         .generate({ resize_to_fill: [1, 1], saver: { quality: 1 } },
                                                   purpose: :variation)

    get "/rails/active_storage/representations/redirect/#{blob.signed_id}/#{forged}/x.webp"
    expect(response).to have_http_status(:not_found)

    get "/rails/active_storage/representations/redirect/#{blob.signed_id}/not-a-key/x.webp"
    expect(response).to have_http_status(:not_found)
  end
end
