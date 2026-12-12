# frozen_string_literal: true

require 'rails_helper'

# The public application form is the marketplace's front door, and every field
# on it is asserted here: a form that collects a contact number the backend
# drops is worse than one that never asked, because the applicant believes it
# was received.
RSpec.describe 'Empire seller application', type: :request do
  let(:headers) { { 'X-Spree-Api-Key' => publishable_key.token, 'Content-Type' => 'application/json' } }

  def apply(attributes)
    post '/api/v3/store/empire/seller_applications', params: attributes.to_json, headers: headers
  end

  def application_attributes(overrides = {})
    {
      shop_name: 'Empire Test Shop',
      name: 'Owner Name',
      email: "apply.#{SecureRandom.hex(4)}@empire.test",
      password: 'Applicant123!',
      password_confirmation: 'Applicant123!'
    }.merge(overrides)
  end

  it 'persists the shop identity the form collects' do
    attributes = application_attributes(legal_name: 'Empire Test Shop Ltd', registration_number: 'REG-77',
                                        description: 'Handwoven carpets from Balkh')
    apply(attributes)
    expect_status!(201)

    seller = Spree::Seller.find_by!(name: 'Empire Test Shop')
    expect(seller.status).to eq('pending')
    expect(seller.legal_name).to eq('Empire Test Shop Ltd')
    expect(seller.registration_number).to eq('REG-77')
    expect(seller.about).to eq('Handwoven carpets from Balkh')
    expect(seller.contact_email).to eq(attributes[:email])
  end

  it 'keeps the contact details 6.0.4 has no column for on the seller metadata' do
    apply(application_attributes(phone: '+93700123456', address: 'Kabul, Shahr-e Naw',
                                 city: 'Kabul', categories: %w[carpets kilims]))
    expect_status!(201)

    seller = Spree::Seller.find_by!(name: 'Empire Test Shop')
    details = seller.metadata.fetch('empire_application')
    expect(details).to include('owner_name' => 'Owner Name', 'phone' => '+93700123456',
                               'address' => 'Kabul, Shahr-e Naw', 'city' => 'Kabul')
    expect(details.fetch('category_ids')).to contain_exactly('carpets', 'kilims')
  end

  it 'omits details that were not sent rather than storing blanks' do
    apply(application_attributes(name: nil))
    expect_status!(201)

    seller = Spree::Seller.find_by!(name: 'Empire Test Shop')
    expect(seller.metadata&.dig('empire_application')).to be_nil
    expect(seller.legal_name).to be_nil
    expect(seller.about).to be_nil
  end

  it 'grants a seller-only membership and never a store staff role' do
    apply(application_attributes)
    expect_status!(201)

    seller = Spree::Seller.find_by!(name: 'Empire Test Shop')
    expect(body_json['id']).to eq(seller.prefixed_id)
    expect(body_json['status']).to eq('pending')

    user = seller.users.last
    expect(user).to be_present
    expect(user.seller_member?).to be(true)
    expect(seller.payouts_enabled?).to be(true) # offline settlement never asks a provider
    expect(seller.sellable?).to be(false) # pending, so nothing is purchasable yet
  end

  it 'rejects an application without a shop name or a long enough password' do
    apply(application_attributes(shop_name: ''))
    expect_status!(422)

    apply(application_attributes(password: 'short', password_confirmation: 'short'))
    expect_status!(422)

    expect(Spree::Seller.count).to eq(0)
  end
end
