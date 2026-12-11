# frozen_string_literal: true

module Empire
  # Approving a payout request is the one irreversible money action Empire
  # exposes, so the reviewer has to name the figure they are approving.
  #
  # The confirmation is checked against the ledger the sweep will actually
  # claim — the seller's completed transfers in that currency that no payout has
  # stamped yet — and a mismatch is a refusal, not a warning: the balance moved
  # between the reviewer reading the screen and pressing approve, which is
  # precisely when a blind approval sends the wrong amount. Nothing is claimed
  # before the figures agree, and the sweep itself remains the only writer of
  # payouts and transfers.
  #
  # Above `Empire.dual_approval_threshold` one approval is not enough. The first
  # administrator's signature is recorded and the request moves to
  # `awaiting_second_approval`; a second, *different* administrator has to
  # confirm the same figure before the sweep runs. Two signatures within one
  # session is not a control, so the same reviewer is refused rather than
  # counted twice.
  class ReviewPayoutRequest
    Result = Struct.new(:success?, :request, :error, :error_code, keyword_init: true)

    def self.call(request:, reviewer:, approve:, reason: nil, expected_amount: nil)
      raise ArgumentError, 'a staff reviewer is required' unless reviewer.is_a?(Spree.admin_user_class)

      ActiveRecord::Base.transaction do
        request.lock!
        return failure(request, 'request_already_reviewed') unless PayoutRequest.open_statuses.include?(request.status.to_sym)

        if approve
          review_approval(request, reviewer, expected_amount)
        else
          request.update!(status: :rejected, rejection_reason: reason.to_s.strip.presence,
                          reviewed_by: reviewer, reviewed_at: Time.current)
          Result.new(success?: true, request: request)
        end
      end
    end

    # What the native sweep would claim for this seller in this currency:
    # completed transfers it has not already stamped with a payout. Negative
    # positions are reported as zero because nothing is ever sent for them.
    #
    # @return [BigDecimal]
    def self.payable_amount(seller, currency)
      amount = seller.seller_transfers.unsettled.settling_in(currency).sum(:settled_amount).to_d
      amount.negative? ? 0.to_d : amount
    end

    # @return [BigDecimal, nil] nil when the caller sent no usable figure
    def self.parse_amount(value)
      return nil if value.blank?

      BigDecimal(value.to_s)
    rescue ArgumentError, TypeError
      nil
    end
    private_class_method :parse_amount

    def self.failure(request, code)
      Result.new(success?: false, request: request, error: I18n.t("empire.#{code}"), error_code: code)
    end
    private_class_method :failure

    # @return [Boolean] true while the figure still needs a second signature
    def self.second_signature_required?(payable)
      threshold = Empire.dual_approval_threshold
      threshold.positive? && payable >= threshold
    end
    private_class_method :second_signature_required?

    def self.review_approval(request, reviewer, expected_amount)
      confirmed = parse_amount(expected_amount)
      return failure(request, 'amount_confirmation_required') if confirmed.nil?

      payable = payable_amount(request.seller, request.currency)
      return failure(request, 'amount_changed') if confirmed != payable

      if second_signature_required?(payable)
        if request.awaiting_second_approval?
          # The same person cannot be both signatures; the figure is theirs to
          # escalate, not to confirm twice.
          return failure(request, 'second_approval_same_reviewer') if request.first_approved_by_id == reviewer.id
        else
          request.update!(status: :awaiting_second_approval, first_approved_by: reviewer,
                          first_approved_at: Time.current, first_approved_amount: payable)
          return Result.new(success?: true, request: request)
        end
      end

      result = Spree.seller_payout_sweep_workflow.call(seller: request.seller, currency: request.currency)
      unless result.success? && result.value.is_a?(Spree::SellerPayout)
        # The balance was real but the sweep declined it — below the seller's
        # minimum, or a provider that will not pay this seller yet. The request
        # stays open so the reviewer can act once the cause is gone.
        return failure(request, 'no_payable_balance')
      end

      request.update!(status: :approved, payout: result.value, reviewed_by: reviewer, reviewed_at: Time.current)
      Result.new(success?: true, request: request)
    end
    private_class_method :review_approval
  end
end
