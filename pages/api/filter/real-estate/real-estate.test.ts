import { expect } from '@jest/globals'
import handler from '.'
import domainFilterHandler from '../domain'
import RealEstate from '@modules/models/RealEstate'
import { mockLoginAs } from '@utils/mockLoginAs'
import { setupTestEnvironment } from '@utils/setupTestEnvironment'
import { domains, realEstates, streets, users } from '@utils/testData'

jest.mock('next-auth', () => ({ getServerSession: jest.fn() }))
jest.mock('@pages/api/auth/[...nextauth]', () => ({ authOptions: {} }))
jest.mock('@pages/api/api.config', () => jest.fn())

setupTestEnvironment()

const NO_STREET_ID = '64d68421d9ba2fc8fea79e01'
const ARCHIVED_DOMAIN = domains[6]
const ARCHIVED_DOMAIN_COMPANY_ID = '64d68421d9ba2fc8fea79e02'

const callHandler = async (
  fn: (req: any, res: any) => Promise<unknown>,
  query: Record<string, string> = {}
) => {
  const res = {
    status: jest.fn(() => res),
    json: jest.fn(),
  } as any
  await fn({ method: 'GET', query } as any, res)
  return { status: res.status, body: res.json.mock.lastCall[0] }
}

const filterCompanyIds = async (query: Record<string, string> = {}) => {
  const { status, body } = await callHandler(handler, query)
  expect(status).toHaveBeenCalledWith(200)
  return body.realEstatesFilter.map((f: { value: unknown }) => String(f.value))
}

const createCompanyWithoutStreet = (domain = domains[0]._id) =>
  RealEstate.create({
    _id: NO_STREET_ID,
    domain,
    companyName: 'no street company',
    adminEmails: [],
    archived: false,
  })

describe('GET /api/filter/real-estate - company without a street', () => {
  it('lists a newly created company that has no street', async () => {
    await createCompanyWithoutStreet()
    await mockLoginAs(users.globalAdmin)

    expect(await filterCompanyIds()).toContain(NO_STREET_ID)
  })

  it('lists it among active companies (archived=false), as the companies page asks', async () => {
    await createCompanyWithoutStreet()
    await mockLoginAs(users.globalAdmin)

    const ids = await filterCompanyIds({ archived: 'false' })

    expect(ids).toContain(NO_STREET_ID)
    expect(ids).toContain(realEstates[1]._id)
  })

  it('lists it for the admin of its domain', async () => {
    await createCompanyWithoutStreet(domains[0]._id)
    await mockLoginAs(users.domainAdmin)

    expect(await filterCompanyIds()).toContain(NO_STREET_ID)
  })

  it('lists a company again after its street was removed', async () => {
    await RealEstate.updateOne(
      { _id: realEstates[1]._id },
      { $set: { street: null } }
    )
    await mockLoginAs(users.globalAdmin)

    expect(await filterCompanyIds({ archived: 'false' })).toContain(
      realEstates[1]._id
    )
  })

  it('still narrows by street when a street filter is chosen', async () => {
    await createCompanyWithoutStreet()
    await mockLoginAs(users.globalAdmin)

    const ids = await filterCompanyIds({ streets: streets[1]._id })

    expect(ids).toContain(realEstates[1]._id)
    expect(ids).not.toContain(NO_STREET_ID)
    expect(ids).not.toContain(realEstates[3]._id)
  })
})

describe('GET /api/filter/real-estate - company of an archived domain', () => {
  beforeEach(async () => {
    await RealEstate.create({
      _id: ARCHIVED_DOMAIN_COMPANY_ID,
      domain: ARCHIVED_DOMAIN._id,
      street: streets[0]._id,
      companyName: 'company of archived domain',
      adminEmails: [],
      archived: false,
    })
  })

  it('lists the active company for a global admin', async () => {
    await mockLoginAs(users.globalAdmin)

    expect(await filterCompanyIds({ archived: 'false' })).toContain(
      ARCHIVED_DOMAIN_COMPANY_ID
    )
  })

  it('lists the active company for the admin of that domain', async () => {
    await mockLoginAs(users.domainAdmin2)

    expect(await filterCompanyIds()).toContain(ARCHIVED_DOMAIN_COMPANY_ID)
  })

  it('does not list it for an admin of another domain', async () => {
    await mockLoginAs(users.domainAdmin)

    expect(await filterCompanyIds()).not.toContain(ARCHIVED_DOMAIN_COMPANY_ID)
  })

  it('keeps the archived domain out of the domains filter', async () => {
    await mockLoginAs(users.globalAdmin)

    const { status, body } = await callHandler(domainFilterHandler)

    expect(status).toHaveBeenCalledWith(200)
    const domainIds = body.domainsFilter.map((f: { value: unknown }) =>
      String(f.value)
    )
    expect(domainIds).not.toContain(ARCHIVED_DOMAIN._id)
    expect(domainIds).toContain(domains[0]._id)
  })
})
