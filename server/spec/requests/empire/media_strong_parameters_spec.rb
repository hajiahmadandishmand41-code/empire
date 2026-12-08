# frozen_string_literal: true

require 'rails_helper'

# Proves that the real `params.permit` path drops an image-processing key from a
# genuine media update — not that a declared list happens to omit one.
#
# The chain under test, from Spree 6.0.4:
#
#   Admin::MediaController#update
#     -> ResourceController#permitted_params
#     -> params.permit(*permitted_attributes)
#     -> resource_permitted_attributes -> declared_permitted_attributes
#     -> request_params_schema(:update).permit_list(:update)
#     -> @resource.assign_attributes(...)
#
# So the assertions are behavioural: a permitted attribute must be persisted,
# a sibling processing key must leave no trace on the record, and the request
# must really have gone through the controller (not been rejected wholesale).
RSpec.describe 'Media writes and strong parameters', type: :request do
  let(:admin) { create(:admin_user, :without_admin_role).tap { |user| empire_store.add_user(user) } }
  let(:product) { create(:product, store: empire_store) }
  let!(:media) { create(:media, viewable: product, alt: 'Original alt') }

  def media_path(record)
    "/api/v3/admin/products/#{product.prefixed_id}/media/#{record.prefixed_id}"
  end

  def patch_media(body, headers)
    patch media_path(media), params: body.to_json, headers: headers
  end

  it 'persists the permitted attribute and leaves no trace of a processing option' do
    patch_media(
      { alt: 'Front view', resize_to_limit: [10, 10], saver: { quality: 1 } },
      admin_headers(admin)
    )

    expect_status!(200)

    media.reload
    # The permitted attribute travelled the real update path and was saved.
    expect(media.alt).to eq('Front view')

    # The processing keys were filtered out before `assign_attributes`.
    # `metadata` is the only jsonb column on this table, so if a stray
    # processing key had survived the permit call it would surface here.
    expect(media.metadata).to be_blank
    expect(media.reload.attributes.to_json).not_to include('resize_to_limit')
  end

  it 'accepts the other declared media attributes alongside a dropped processing key' do
    patch_media(
      { alt: 'Second view', position: 3, focal_point_x: 0.25, focal_point_y: 0.75,
        resize_to_fill: [5, 5] },
      admin_headers(admin)
    )

    expect_status!(200)

    media.reload
    # Several legitimate attributes written in one request: proof the update
    # was accepted normally rather than short-circuited.
    expect(media.alt).to eq('Second view')
    expect(media.position).to eq(3)
    expect(media.focal_point_x).to eq(0.25)
    expect(media.focal_point_y).to eq(0.75)

    # The processing key is a *permitted-name* miss, so it is discarded:
    # nothing about `resize_to_fill` reaches any column.
    expect(media.attributes.to_json).not_to include('resize_to_fill')
  end

  it 'treats a request of nothing but a processing key as an empty update' do
    patch_media({ saver: { quality: 1 } }, admin_headers(admin))

    # Every key filtered out: the record is untouched rather than errored.
    expect_status!(200)
    expect(media.reload.alt).to eq('Original alt')
  end

  it 'never applies the write without an admin credential' do
    patch_media({ alt: 'Anonymous edit' }, { 'Content-Type' => 'application/json' })

    expect(response.status).to be_in([401, 403])
    expect(media.reload.alt).to eq('Original alt')
  end
end
