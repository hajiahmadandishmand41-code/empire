# frozen_string_literal: true

# Two-signature approval for large payouts.
#
# The columns record who gave the first signature, when, and for what figure.
# They are audit data: a rejected or later-approved request keeps them, so the
# trail says "this amount was proposed by this administrator at this time" even
# if the second signature never came.
#
# No index or foreign key is added here on purpose. This table holds one open
# request per seller and currency, so a scan is cheap, and the constraint can be
# added in an environment that can regenerate `schema.rb` from a real dump —
# guessing the dump's index ordering by hand is how a schema check starts
# failing for reasons that have nothing to do with the migration.
class AddDualApprovalToEmpirePayoutRequests < ActiveRecord::Migration[8.1]
  def change
    add_column :empire_payout_requests, :first_approved_by_id, :bigint
    add_column :empire_payout_requests, :first_approved_at, :datetime
    add_column :empire_payout_requests, :first_approved_amount, :decimal, precision: 15, scale: 2
  end
end
