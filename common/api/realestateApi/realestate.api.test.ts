import { configureStore } from '@reduxjs/toolkit'
import { realestateApi } from './realestate.api'
import { IRealestate } from './realestate.api.types'

const respond = (data: unknown): Response =>
  new Response(JSON.stringify({ success: true, data }), {
    headers: { 'Content-Type': 'application/json' },
  })

describe('realestateApi cache', () => {
  const originalFetch = global.fetch
  const OriginalRequest = global.Request

  beforeAll(() => {
    // fetchBaseQuery builds a relative URL, which needs a base outside a browser.
    global.Request = class extends OriginalRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(
          typeof input === 'string'
            ? new URL(input, 'http://localhost')
            : input,
          init
        )
      }
    }
  })

  afterAll(() => {
    global.fetch = originalFetch
    global.Request = OriginalRequest
  })

  it('reloads an empty company list after the first company is added', async () => {
    const companies: unknown[] = []
    global.fetch = jest.fn(async (request: Request) => {
      if (request.method !== 'POST') return respond(companies)
      const company = { _id: 'c-1', companyName: 'Квартира №1' }
      companies.push(company)
      return respond(company)
    }) as unknown as typeof fetch

    const store = configureStore({
      reducer: { [realestateApi.reducerPath]: realestateApi.reducer },
      middleware: (getDefault) => getDefault().concat(realestateApi.middleware),
    })
    const { getAllRealEstate, addRealEstate } = realestateApi.endpoints
    const list = getAllRealEstate.initiate({ domainId: 'd-1' })
    const query = store.dispatch(list)
    await query

    await store.dispatch(addRealEstate.initiate({} as IRealestate))
    await Promise.all(
      store.dispatch(realestateApi.util.getRunningQueriesThunk())
    )

    const state = getAllRealEstate.select({ domainId: 'd-1' })(store.getState())
    expect(state.data?.data).toHaveLength(1)
    query.unsubscribe()
  })
})
