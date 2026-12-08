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
# Both advisories need a name chosen by a client to reach
# `ImageProcessing::Builder`: an *operation* name for GHSA-jm85-wxjw-3vv5, a
# loader/saver *option* name for GHSA-v99p-m5vm-fqqc. These examples assert each
# link in the chain that would have to carry one. If Spree or this app ever
# exposes such a name, they fail instead of the analysis quietly going stale.
RSpec.describe 'Image processing exposure', type: :model do
  describe 'the dispatch both advisories need a client to reach' do
    it 'turns any operation name into a builder step, so the name must never be a client choice' do
      # GHSA-jm85-wxjw-3vv5: `#apply` sends each transformation name to the
      # builder, and `method_missing` turns *any* unknown name into an
      # operation when the builder has a source. Rails passes an Array argument
      # as splatted args and a Hash as keyword arguments, so a client-chosen
      # name — `branch` with a `processor:` key, for instance — writes into
      # ImageProcessing's own option hash. That is the code-execution path, and
      # it works on Vips as well as MiniMagick.
      builder = ImageProcessing::Vips.new(source: '/tmp/any-file')

      expect(builder).to respond_to(:branch)
      # Not refused here: the name is accepted and only fails when the pipeline
      # runs against the accumulator. So the protection has to be that no
      # client can supply the name — which the rest of this file asserts.
      expect { builder.totally_arbitrary_operation_abcdef }.not_to raise_error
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
    end

    it 'uses a frozen server-side constant for the saver options' do
      # GHSA-v99p-m5vm-fqqc abuses option *names* handed to `#saver`/`#loader`.
      # Spree hands over this one constant and never calls `loader` at all, so
      # no request-derived option name exists on that path.
      expect(Spree::Media::WEBP_SAVER_OPTIONS).to be_frozen
      expect(Spree::Media::WEBP_SAVER_OPTIONS.keys).to contain_exactly(
        :strip, :quality, :lossless, :alpha_q, :reduction_effort, :smart_subsample
      )
    end

    it 'refuses an undeclared variant name rather than treating it as an operation' do
      # `source.variant(variant_name)` is the exact call Spree makes in its media
      # serializers and image helpers. Active Storage resolves a symbol through
      # the declared named variants and raises for anything else, so a client
      # cannot smuggle `saver`, `resize_to_limit` or any other operation in as a
      # "size". Persisted, because an unsaved record has no attachment row to
      # resolve against and the delegating proxy would answer nil.
      media = create(:media)
      %w[saver resize_to_limit loader convert branch operation].each do |name|
        expect do
          media.attachment.variant(name.to_sym)
        end.to raise_error(ArgumentError, /Cannot find variant/), "variant #{name.inspect} was accepted"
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

      # The transformer hands `#apply` its operations. It is also the object that
      # would have to be the MiniMagick one for GHSA-v99p's loader/saver path to
      # exist here.
      expect(ActiveStorage::Transformers::Vips.new({}).send(:processor)).to eq(ImageProcessing::Vips)
    end
  end

  describe 'what a client may write on a media row' do
    # Resolved through the controller, not the bare request schema: the admin
    # media controller is what actually builds the `params.permit` list, and it
    # adds the transport fields (`attachment`, `url`, `signed_id`,
    # `source_media_id`, `variant_ids`) on top of `MediaRequestSchema`.
    let(:controller_class) { Spree::Api::V3::Admin::MediaController }
    let(:processing_names) do
      %w[resize_to_limit resize_to_fill saver loader convert operation
         strip quality crop transformation branch format]
    end

    def permitted_names(action)
      controller_class.request_params_schema(action).permit_list(action).flat_map do |entry|
        entry.is_a?(Hash) ? entry.keys : [entry]
      end.map(&:to_s)
    end

    it 'accepts only declared, non-processing fields on create' do
      names = permitted_names(:create)

      # Transport the controller adds, plus the merchandising metadata Spree
      # declares. Nothing here names an image operation or option.
      expect(names).to contain_exactly(
        'alt', 'position', 'media_type', 'external_video_url', 'poster_signed_id',
        'focal_point_x', 'focal_point_y',
        'attachment', 'url', 'signed_id', 'source_media_id', 'variant_ids'
      )
      expect(names & processing_names).to be_empty
    end

    it 'accepts only declared, non-processing fields on update' do
      names = permitted_names(:update)

      # `create`-only transport (`url`, `signed_id`, `source_media_id`) drops
      # out on update; an update keeps its existing file. The processing
      # surface must stay just as closed as on create.
      expect(names).to contain_exactly(
        'alt', 'position', 'media_type', 'external_video_url', 'poster_signed_id',
        'focal_point_x', 'focal_point_y', 'attachment', 'variant_ids'
      )
      expect(names & processing_names).to be_empty
    end

    it 'narrows update relative to create rather than widening it' do
      create_only = permitted_names(:create) - permitted_names(:update)

      expect(create_only).to contain_exactly('url', 'signed_id', 'source_media_id')
      expect(permitted_names(:update) - permitted_names(:create)).to be_empty
    end

    it 'drops a processing parameter sent alongside a real media write' do
      # The behaviour that matters: an unknown key is not permitted at all, so
      # it never reaches the model or any later processing step.
      permitted = permitted_names(:create)
      submitted = { alt: 'Front view', resize_to_limit: [10, 10], saver: { quality: 1 } }

      kept = submitted.keys.map(&:to_s) & permitted

      expect(kept).to eq(['alt'])
    end
  end
end
