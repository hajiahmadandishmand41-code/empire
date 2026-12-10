# frozen_string_literal: true

module Empire
  # Fixed-window rate limiting for the endpoints that accept credentials.
  #
  # Login, registration and password resets are the only unauthenticated writes
  # in the store that cost a database round trip and can be driven by a script:
  # an unlimited login form is an offline-guessing oracle, and an unlimited
  # reset form is a way to burn an SMS or mail budget on someone else's address.
  # Everything else already requires a token, so it is out of scope here.
  #
  # This is deliberately a Rack middleware rather than a controller concern: the
  # auth controllers belong to Spree, so the alternative is decorating three
  # vendor controllers and hoping none of them change. One middleware, keyed on
  # the path and method, covers all three plus the seller and admin audiences.
  #
  # The counter lives in `Rails.cache`, which is Solid Cache in production and
  # therefore shared by every Puma worker and every web replica; a
  # process-local counter would give each worker its own allowance. The test
  # environment uses a null store, where `increment` returns nil and the
  # middleware steps aside — the spec swaps in a memory store to exercise it.
  class RateLimit
    Rule = Struct.new(:limit, :period, :name, keyword_init: true)

    # Paths are matched by an anchored regexp against the request path, so a
    # crafted path such as `/api/v3/store/password_resets/..` cannot slip past.
    RULES = {
      [%r{\A/api/v3/(?:store|admin|seller)/auth/login\z}, :post] =>
        Rule.new(limit: 10, period: 180, name: 'login'),
      [%r{\A/api/v3/(?:store|admin|seller)/auth/refresh\z}, :post] =>
        Rule.new(limit: 60, period: 180, name: 'refresh'),
      [%r{\A/api/v3/store/customers\z}, :post] =>
        Rule.new(limit: 5, period: 600, name: 'register'),
      [%r{\A/api/v3/store/password_resets\z}, :post] =>
        Rule.new(limit: 5, period: 600, name: 'reset_request'),
      [%r{\A/api/v3/store/password_resets/[^/]+\z}, :patch] =>
        Rule.new(limit: 10, period: 600, name: 'reset_submit')
    }.freeze

    class << self
      # Overridable so a spec can substitute a memory store; nil means "use the
      # application cache at the moment of the request", not "capture it now".
      attr_writer :store

      def store
        @store || Rails.cache
      end
    end

    def initialize(app)
      @app = app
    end

    def call(env)
      rule = rule_for(env)
      return @app.call(env) if rule.nil?

      count = self.class.store.increment(key_for(rule, env), 1, expires_in: rule.period)
      return @app.call(env) if count.nil? || count <= rule.limit

      too_many_requests(rule)
    end

    private

    def rule_for(env)
      verb = env['REQUEST_METHOD'].to_s.downcase.to_sym
      path = env['PATH_INFO'].to_s
      _match, rule = RULES.find { |(pattern, method), _rule| method == verb && pattern.match?(path) }
      rule
    end

    def key_for(rule, env)
      "empire:rate-limit:#{rule.name}:#{client_ip(env)}"
    end

    # `action_dispatch.remote_ip` is resolved by RemoteIp ahead of this
    # middleware, so X-Forwarded-For has already been narrowed to one address
    # taken from the trusted proxies rather than trusted verbatim.
    def client_ip(env)
      env['action_dispatch.remote_ip']&.to_s || env['REMOTE_ADDR'].to_s
    end

    def too_many_requests(rule)
      body = {
        error: {
          code: 'rate_limited',
          message: I18n.t('empire.rate_limited'),
          retry_after: rule.period
        }
      }.to_json
      [429, {
        'Content-Type' => 'application/json; charset=utf-8',
        'Content-Length' => body.bytesize.to_s,
        'Cache-Control' => 'no-store',
        'Retry-After' => rule.period.to_s
      }, [body]]
    end
  end
end
