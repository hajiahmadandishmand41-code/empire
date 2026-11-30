# frozen_string_literal: true

module Empire
  module Pagination
    extend ActiveSupport::Concern

    DEFAULT_PAGE_LIMIT = 25
    MAX_PAGE_LIMIT = 100

    private

    def paginate_collection(scope)
      page = positive_integer_param(:page, default: 1)
      limit = [positive_integer_param(:limit, default: DEFAULT_PAGE_LIMIT), MAX_PAGE_LIMIT].min
      count = scope.count
      pages = (count.to_f / limit).ceil
      records = scope.offset((page - 1) * limit).limit(limit).to_a
      from = records.any? ? ((page - 1) * limit) + 1 : nil
      to = from && (from + records.length - 1)

      meta = {
        page: page,
        limit: limit,
        count: count,
        pages: pages,
        from: from,
        to: to,
        in: records.length,
        previous: page > 1 ? page - 1 : nil,
        next: page < pages ? page + 1 : nil
      }

      [records, meta]
    end

    def positive_integer_param(name, default:)
      value = Integer(params[name].to_s, 10)
      value.positive? ? value : default
    rescue ArgumentError, TypeError
      default
    end
  end
end
