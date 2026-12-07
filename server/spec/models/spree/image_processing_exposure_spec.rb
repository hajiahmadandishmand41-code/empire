# frozen_string_literal: true

require 'rails_helper'

# Pins the exposure analysis behind the two `image_processing` advisories that
# bundle-audit keeps open on 1.14.0: GHSA-jm85-wxjw-3vv5 and GHSA-v99p-m5vm-fqqc.
#
# Spree 6.0.4 pins `image_processing ~> 1.2`; 6.0.5, 6.0.6 and 6.0.7 do too, and
# the first patched release is 2.0.1 / 2.0.3, so the dependency cannot be raised
# without leaving Spree's range. docs/SECURITY.md records that as an upstream
# blocker for the CEO's decision, not as accepted risk.
#
# These examples are the facts that analysis rests on. Both advisories need an
# operation name, or a loader/saver option name, chosen by a client to reach
# `ImageProcessing::Builder`. Each example below asserts one link in the chain
# that would have to exist for that: the dispatch, the processor, the
# transformations Spree declares, the attributes a request may write, and what
# a representation URL does with a key the app did not sign. If Spree or this app
# ever exposes one of those, the examples fail instead of the analysis quietly
# going stale.
RSpec.describe 'Image processing exposure', type: :model do
  describe 'the dispatch both advisories need a client to reach' do
    it 'sends any operation name to the builder, so the name must never be a client choice' do
      # GHSA-jm85-wxjw-3vv5: `#apply` sends each transformation name to the
      # builder, and `method_missing` turns *any* unknown name into an
      # operation. Rails passes an Array argument as splatted args and a Hash
      # as keyword arguments, so a name the client chose — `branch` with a
      # `processor:` key, for instance — writes into ImageProcessing's own
      # option hash. That is arbitrary code execution, and it works on Vips as
      # well as MiniMagick, so the processor alone is not the whole answer.
      builder = ImageProcessing::Vips.new({})

      expect(builder).to respond_to(:branch)
      expect { builder.totally_arbitrary_operation_abcdef }.to raise_error(StandardError)
    end
  end

  describe 'the transformations Spree asks for' do
    it 'comes only from configuration, for every size the API offers' do
      reflection = Spree::Media.attachment_reflections.fetch('attachment')
      sizes = Spree::Config.product_image_variant_sizes

      sizes.each_key do |name|
        transformations = reflection.named_variants.fetch(name).transformations

        # Exactly what spree/core/app/models/spree/media.rb declares: a literal
        # format, the configured pixel box, and a frozen server-side saver
        # constant. No key and no value can originate in a request.
        expect(transformations).to eq(format: 'webp',
                                      resize_to_fill: sizes[name],
                                      saver: Spree::Media::WEBP_SAVER_OPTIONS)
      end

      embed = reflection.named_variants.fetch(:embed).transformations
      expect(embed).to eq(format: 'webp',
                          resize_to_limit: Spree::Config.rich_text_image_size,
                          saver: Spree::Media::WEBP_SAVER_OPTIONS)

      # GHSA-v99p-m5vm-fqqc abuses option *names* handed to `#saver`/`#loader`.
      # Spree hands over this one constant and never calls `loader` at all, so
      # there is no request-derived name on that path.
      expect(Spree::Media::WEBP_SAVER_OPTIONS).to be_frozen
      expect(Spree::Media::WEBP_SAVER_OPTIONS.keys).to contain_exactly(
        :strip, :quality, :lossless, :alpha_q, :reduction_effort, :smart_subsample
      )
    end

    it 'refuses an undeclared variant name rather than treating it as an operation' do
      # Active Storage resolves a symbol through the declared named variants and
      # raises for anything else, so a client cannot smuggle `saver`,
      # `resize_to_limit` or any other operation in as a "size".
      attachment = build(:media).attachment
      %w[saver resize_to_limit loader convert branch operation].each do |name|
        expect { attachment.send(:transformations_by_name, name.to_sym) }.to raise_error(
          ArgumentError, /Cannot find variant/, "variant #{name.inspect} was accepted"
        )
      end
    end
  end

  describe 'the processor Active Storage uses' do
    it 'is libvips, not the MiniMagick backend GHSA-v99p-m5vm-fqqc is limited to' do
      # config/application.rb calls `config.load_defaults 8.1`, and Rails' 7.0
      # defaults set `active_storage.variant_processor = :vips`; the Railtie
      # only falls back to :mini_magick when nothing set it. Assert the value
      # resolved at boot, not the initializer that produced it.
      expect(Rails.application.config.active_storage.variant_processor).to eq(:vips)
      expect(ActiveStorage.variant_processor).to eq(:vips)
      expect(ActiveStorage.variant_transformer).to eq(ActiveStorage::Transformers::Vips)

      # The transformer is the object that hands `#apply` its operations. It is
      # also what would have to be the MiniMagick one for GHSA-v99p's
      # loader/saver path to exist here.
      expect(ActiveStorage::Transformers::Vips.new({}).send(:processor)).to eq(ImageProcessing::Vips)
    end
  end

  describe 'what a client may write on a media row' do
    it 'exposes no processing operation or option' do
      # The schema Spree vets media writes with, resolved the same way the
      # controller resolves it. `attachment`, `signed_id` and `url` are
      # transport the controller adds on top; none of them names an operation.
      schema = Spree::Api::V3::MediaRequestSchema.definition
      permit_list = schema.permit_list(:create)
      passed = permit_list.flat_map do |entry|
        entry.is_a?(Hash) ? entry.keys : [entry]
      end.map(&:to_s)

      expect(passed).to contain_exactly('alt', 'position', 'media_type', 'external_video_url',
                                        'poster_signed_id', 'focal_point_x', 'focal_point_y')

      processing_names = %w[resize_to_limit resize_to_fill saver loader convert operation
                            strip quality crop transformation branch format]
      expect(passed & processing_names).to be_empty
    end
  end

  describe 'a representation URL a client can actually reach' do
    it 'renders a signed derivative for real' do
      blob = create(:media).attachment.blob
      # The key is one this app signed, exactly as Spree mints it from config.
      variation_key = ActiveStorage::Variation.encode(format: 'webp', resize_to_fill: [80, 80])

      get "/rails/active_storage/representations/redirect/#{blob.signed_id}/#{variation_key}/x.webp"

      # Redirect controller: 302 to the service URL, with the bytes already
      # generated by libvips. A failure here means the pipeline, not the auth
      # story, is broken.
      expect(response).to have_http_status(:redirect)
      variant = ActiveStorage::Variation.wrap(variation_key)
      expect(variant.transformations).to eq(format: 'webp', resize_to_fill: [80, 80])
    end

    it 'refuses a variation key the app did not sign' do
      blob = create(:media).attachment.blob

      # A key sealed with a different secret, i.e. a client-authored
      # transformation hash. This is the exact shape an attacker needs to run
      # operations or options of their choosing; it must be rejected before any
      # processing happens.
      foreign_verifier = ActiveSupport::MessageVerifier.new(SecureRandom.hex(64))
      forged = foreign_verifier.generate({ resize_to_fill: [1, 1], saver: { quality: 1 } },
                                         purpose: :variation)

      get "/rails/active_storage/representations/redirect/#{blob.signed_id}/#{forged}/x.webp"
      expect(response).to have_http_status(:not_found)

      get "/rails/active_storage/representations/redirect/#{blob.signed_id}/not-a-key/x.webp"
      expect(response).to have_http_status(:not_found)
    end
  end
end
