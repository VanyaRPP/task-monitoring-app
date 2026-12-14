/**
 * @jest-environment node
 */

import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose, { Types } from 'mongoose'

import Payment from '@modules/models/Payment'
import RealEstate from '@modules/models/RealEstate'
import Domain from '@modules/models/Domain'
import Street from '@modules/models/Street'
import Service from '@modules/models/Service'
import { PaymentStatus } from '@common/api/paymentApi/payment.api.types'
import { duplicatePayments, getPayments } from './payment.service'
import { testConnectOptions } from '@utils/setupTestEnvironment'

jest.mock('@common/services/profitService/profit.service', () => ({
  __esModule: true,
  default: { create: jest.fn() },
}))

jest.mock('@utils/email/sendInvoiceEmail', () => ({
  sendInvoiceEmail: jest.fn(),
}))

jest.setTimeout(120000)

let mongo: MongoMemoryServer

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  await mongoose.connect(mongo.getUri(), testConnectOptions)
}, 120000)

afterAll(async () => {
  await mongoose.disconnect()
  await mongo.stop()
})

afterEach(async () => {
  await Promise.all([
    Payment.deleteMany({}),
    RealEstate.deleteMany({}),
    Domain.deleteMany({}),
    Street.deleteMany({}),
    Service.deleteMany({}),
  ])
})

async function seedScope({
  companyAdminEmail,
  domainAdminEmail = companyAdminEmail,
}: {
  companyAdminEmail: string
  domainAdminEmail?: string
}) {
  const street = await Street.create({
    address: 'вул. Тестова, 1',
    city: 'Київ',
  })
  const domain = await Domain.create({
    name: 'Test domain',
    adminEmails: [domainAdminEmail],
    streets: [street._id],
    description: 'd',
  })
  const company = await RealEstate.create({
    domain: domain._id,
    street: street._id,
    companyName: 'Test company',
    description: 'c',
    adminEmails: [companyAdminEmail],
  })
  return { street, domain, company }
}

async function seedPayment({
  domain,
  street,
  company,
  invoiceNumber,
  date = new Date('2026-03-01'),
  type = 'debit',
  monthService,
}: {
  domain: Types.ObjectId | string
  street: Types.ObjectId | string
  company: Types.ObjectId | string
  invoiceNumber: number
  date?: Date
  type?: 'debit' | 'credit'
  monthService?: Types.ObjectId | string
}) {
  return Payment.create({
    invoiceNumber,
    type,
    invoiceCreationDate: date,
    domain,
    street,
    company,
    generalSum: 100,
    invoice: [],
    ...(monthService ? { monthService } : {}),
  })
}

/** A month service dated mid-month - the same month in UTC and Kyiv. */
async function seedMonthService(
  scope: { domain: Types.ObjectId | string; street: Types.ObjectId | string },
  isoMonth: string // 'YYYY-MM'
) {
  return Service.create({
    domain: scope.domain,
    street: scope.street,
    date: new Date(`${isoMonth}-15T12:00:00Z`),
  })
}

describe('getPayments — integration', () => {
  it('global admin: returns all payments without filters', async () => {
    const { domain, street, company } = await seedScope({
      companyAdminEmail: 'owner@test.com',
    })
    await seedPayment({
      domain: domain._id,
      street: street._id,
      company: company._id,
      invoiceNumber: 1,
    })

    const result = await getPayments(
      { limit: '10', skip: '0' },
      {
        isGlobalAdmin: true,
        isDomainAdmin: false,
        isUser: false,
        user: { email: 'globalAdmin@test.com' },
      }
    )

    expect(result.success).toBe(true)
    expect(result.total).toBe(1)
    expect(result.data).toHaveLength(1)
  })

  it('domain admin with single-domain scope (regression for $in parse error)', async () => {
    const adminEmail = 'domain-admin@test.com'
    const { domain, street, company } = await seedScope({
      companyAdminEmail: adminEmail,
      domainAdminEmail: adminEmail,
    })
    await seedPayment({
      domain: domain._id,
      street: street._id,
      company: company._id,
      invoiceNumber: 1,
    })

    await expect(
      getPayments(
        { limit: '10', skip: '0' },
        {
          isGlobalAdmin: false,
          isDomainAdmin: true,
          isUser: false,
          user: { email: adminEmail },
        }
      )
    ).resolves.toMatchObject({ success: true, total: 1 })
  })

  it('user with payments referencing deleted companies does not crash', async () => {
    const userEmail = 'user@test.com'
    const { domain, street, company } = await seedScope({
      companyAdminEmail: userEmail,
    })
    await seedPayment({
      domain: domain._id,
      street: street._id,
      company: company._id,
      invoiceNumber: 1,
    })
    // payment referencing a company that no longer exists
    await seedPayment({
      domain: domain._id,
      street: street._id,
      company: new Types.ObjectId(),
      invoiceNumber: 2,
    })

    const result = await getPayments(
      { limit: '10', skip: '0' },
      {
        isGlobalAdmin: false,
        isDomainAdmin: false,
        isUser: true,
        user: { email: userEmail },
      }
    )

    expect(result.success).toBe(true)
    expect(result.total).toBe(1)
  })
})

const asGlobalAdmin = {
  isGlobalAdmin: true,
  isDomainAdmin: false,
  isUser: false,
  user: { email: 'globalAdmin@test.com' },
}

describe('getPayments — credit above debit within one displayed day', () => {
  const listOrder = async (query = {}) => {
    const result = await getPayments(
      { limit: '50', skip: '0', ...query },
      asGlobalAdmin
    )
    return result.data.map((payment: any) => ({
      invoiceNumber: payment.invoiceNumber,
      type: payment.type,
    }))
  }

  const seedScopedPayments = async () => {
    const { domain, street, company } = await seedScope({
      companyAdminEmail: 'owner@test.com',
    })
    return { domain: domain._id, street: street._id, company: company._id }
  }

  it('puts the credit first even though the debit was entered later that day', async () => {
    const scope = await seedScopedPayments()

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      type: 'credit',
      date: new Date('2026-07-08T06:00:00Z'), // 09:00 Kyiv
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      type: 'debit',
      date: new Date('2026-07-08T11:00:00Z'), // 14:00 Kyiv
    })

    expect(await listOrder()).toEqual([
      { invoiceNumber: 1, type: 'credit' },
      { invoiceNumber: 2, type: 'debit' },
    ])
  })

  it('applies the same order to the newest date as to every older one', async () => {
    const scope = await seedScopedPayments()

    // Three days, each with the debit entered later in the day than the credit.
    await seedPayment({
      ...scope,
      invoiceNumber: 10,
      type: 'credit',
      date: new Date('2026-07-06T06:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 11,
      type: 'debit',
      date: new Date('2026-07-06T15:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 20,
      type: 'credit',
      date: new Date('2026-07-07T06:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 21,
      type: 'debit',
      date: new Date('2026-07-07T15:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 30,
      type: 'credit',
      date: new Date('2026-07-08T06:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 31,
      type: 'debit',
      date: new Date('2026-07-08T15:00:00Z'),
    })

    expect((await listOrder()).map((p) => p.invoiceNumber)).toEqual([
      30, 31, 20, 21, 10, 11,
    ])
  })

  it('groups a late-evening payment with the day the table renders, not the UTC day', async () => {
    const scope = await seedScopedPayments()

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      type: 'debit',
      date: new Date('2026-07-03T09:00:00Z'), // 12:00 Kyiv, 3 липня
    })

    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      type: 'credit',
      date: new Date('2026-07-03T21:30:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 3,
      type: 'debit',
      date: new Date('2026-07-04T09:00:00Z'), // 12:00 Kyiv, 4 липня
    })

    expect((await listOrder()).map((p) => p.invoiceNumber)).toEqual([2, 3, 1])
  })

  it('keeps the order in winter, when Kyiv is UTC+2 rather than UTC+3', async () => {
    const scope = await seedScopedPayments()

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      type: 'credit',
      date: new Date('2026-01-14T22:30:00Z'), // 00:30 Kyiv, 15 січня
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      type: 'debit',
      date: new Date('2026-01-15T12:00:00Z'), // 14:00 Kyiv, 15 січня
    })

    expect(await listOrder()).toEqual([
      { invoiceNumber: 1, type: 'credit' },
      { invoiceNumber: 2, type: 'debit' },
    ])
  })

  it('keeps a mark-paid credit (invoice instant + 1ms) above its invoice', async () => {
    const scope = await seedScopedPayments()

    const invoiceDate = new Date('2026-07-08T11:00:00Z')
    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      type: 'debit',
      date: invoiceDate,
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      type: 'credit',
      date: new Date(invoiceDate.getTime() + 1),
    })

    expect(await listOrder()).toEqual([
      { invoiceNumber: 2, type: 'credit' },
      { invoiceNumber: 1, type: 'debit' },
    ])
  })

  it("keeps a credit next to its debit when another company's debit lands between them", async () => {
    const scope = await seedScopedPayments()
    const otherCompany = await RealEstate.create({
      domain: scope.domain,
      street: scope.street,
      companyName: 'Other company',
      description: 'c',
      adminEmails: ['other@test.com'],
    })

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      type: 'debit',
      date: new Date('2026-08-26T07:00:00Z'),
    })
    await seedPayment({
      ...scope,
      company: otherCompany._id,
      invoiceNumber: 2,
      type: 'debit',
      date: new Date('2026-08-26T09:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 3,
      type: 'credit',
      date: new Date('2026-08-26T11:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 4,
      type: 'debit',
      date: new Date('2026-08-25T07:00:00Z'),
    })
    await seedPayment({
      ...scope,
      company: otherCompany._id,
      invoiceNumber: 5,
      type: 'debit',
      date: new Date('2026-08-25T09:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 6,
      type: 'credit',
      date: new Date('2026-08-25T11:00:00Z'),
    })

    expect(await listOrder()).toEqual([
      { invoiceNumber: 3, type: 'credit' },
      { invoiceNumber: 1, type: 'debit' },
      { invoiceNumber: 2, type: 'debit' },
      { invoiceNumber: 6, type: 'credit' },
      { invoiceNumber: 4, type: 'debit' },
      { invoiceNumber: 5, type: 'debit' },
    ])
  })

  it('orders company groups within a day by their newest entry', async () => {
    const scope = await seedScopedPayments()
    const otherCompany = await RealEstate.create({
      domain: scope.domain,
      street: scope.street,
      companyName: 'Other company',
      description: 'c',
      adminEmails: ['other@test.com'],
    })

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      type: 'credit',
      date: new Date('2026-08-26T06:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      type: 'debit',
      date: new Date('2026-08-26T06:00:00Z'),
    })
    await seedPayment({
      ...scope,
      company: otherCompany._id,
      invoiceNumber: 3,
      type: 'debit',
      date: new Date('2026-08-26T12:00:00Z'),
    })

    expect((await listOrder()).map((p) => p.invoiceNumber)).toEqual([3, 1, 2])
  })

  it('orders newest first within a day once the type is equal', async () => {
    const scope = await seedScopedPayments()

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      type: 'debit',
      date: new Date('2026-07-08T06:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      type: 'debit',
      date: new Date('2026-07-08T15:00:00Z'),
    })

    expect((await listOrder()).map((p) => p.invoiceNumber)).toEqual([2, 1])
  })

  it('holds the order across pages', async () => {
    const scope = await seedScopedPayments()

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      type: 'credit',
      date: new Date('2026-07-08T06:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      type: 'debit',
      date: new Date('2026-07-08T15:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 3,
      type: 'credit',
      date: new Date('2026-07-07T06:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 4,
      type: 'debit',
      date: new Date('2026-07-07T15:00:00Z'),
    })

    const page1 = await getPayments({ limit: '2', skip: '0' }, asGlobalAdmin)
    const page2 = await getPayments({ limit: '2', skip: '2' }, asGlobalAdmin)

    expect(page1.data.map((p: any) => p.invoiceNumber)).toEqual([1, 2])
    expect(page2.data.map((p: any) => p.invoiceNumber)).toEqual([3, 4])
    expect(page1.total).toBe(4)
  })

  it('still applies schema defaults that a raw aggregation would drop', async () => {
    const scope = await seedScopedPayments()

    // Written straight through the driver, the way pre-status documents were
    // stored: no `status`, `currency` or `template` field at all.
    await Payment.collection.insertOne({
      ...scope,
      invoiceNumber: 1,
      type: 'debit',
      invoiceCreationDate: new Date('2026-07-08T11:00:00Z'),
      generalSum: 100,
      invoice: [],
    })

    const { data } = await getPayments(
      { limit: '10', skip: '0' },
      asGlobalAdmin
    )
    const [payment] = data as any[]

    expect(payment.status).toBe('draft')
    expect(payment.currency).toBe('UAH')
    expect(payment.template).toBe('classic')
  })
})

describe('getPayments — sorting by «Дата створення» ignores the time of day', () => {
  const listNumbers = async () =>
    (await getPayments({ limit: '50', skip: '0' }, asGlobalAdmin)).data.map(
      (payment: any) => payment.invoiceNumber
    )

  it('puts every invoice of 13.11 before every invoice of 12.11', async () => {
    const { domain, street, company } = await seedScope({
      companyAdminEmail: 'owner@test.com',
    })
    const scope = {
      domain: domain._id,
      street: street._id,
      company: company._id,
    }

    // Kyiv is UTC+2 in November.
    await seedPayment({
      ...scope,
      invoiceNumber: 5,
      date: new Date('2026-11-12T06:30:00Z'),
    }) // 12.11 08:30
    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      date: new Date('2026-11-13T16:45:00Z'),
    }) // 13.11 18:45
    await seedPayment({
      ...scope,
      invoiceNumber: 4,
      date: new Date('2026-11-12T20:50:00Z'),
    }) // 12.11 22:50
    await seedPayment({
      ...scope,
      invoiceNumber: 3,
      date: new Date('2026-11-13T07:10:00Z'),
    }) // 13.11 09:10
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      date: new Date('2026-11-13T12:20:00Z'),
    }) // 13.11 14:20

    expect(await listNumbers()).toEqual([1, 2, 3, 4, 5])
  })

  it('keeps one day together even when another company falls between its times', async () => {
    const { domain, street, company } = await seedScope({
      companyAdminEmail: 'owner@test.com',
    })
    const other = await RealEstate.create({
      domain: domain._id,
      street: street._id,
      companyName: 'Other company',
      description: 'c',
      adminEmails: ['other@test.com'],
    })
    const scope = { domain: domain._id, street: street._id }

    await seedPayment({
      ...scope,
      company: company._id,
      invoiceNumber: 1,
      date: new Date('2026-11-13T16:45:00Z'),
    })
    await seedPayment({
      ...scope,
      company: other._id,
      invoiceNumber: 2,
      date: new Date('2026-11-13T12:20:00Z'),
    })
    await seedPayment({
      ...scope,
      company: company._id,
      invoiceNumber: 3,
      date: new Date('2026-11-13T07:10:00Z'),
    })
    await seedPayment({
      ...scope,
      company: other._id,
      invoiceNumber: 4,
      date: new Date('2026-11-12T20:50:00Z'),
    })

    // 13.11 is one group (company first by its newest entry), then 12.11.
    expect(await listNumbers()).toEqual([1, 3, 2, 4])
  })

  it('orders one creation day by the «За місяць» month, newest first', async () => {
    const { domain, street, company } = await seedScope({
      companyAdminEmail: 'owner@test.com',
    })
    const other = await RealEstate.create({
      domain: domain._id,
      street: street._id,
      companyName: 'Other company',
      description: 'c',
      adminEmails: ['other@test.com'],
    })
    const scope = { domain: domain._id, street: street._id }
    const [may, april, march] = await Promise.all(
      ['2026-05', '2026-04', '2026-03'].map((m) => seedMonthService(scope, m))
    )

    // Added in the "wrong" order: the oldest month is the latest entry.
    await seedPayment({
      ...scope,
      company: company._id,
      invoiceNumber: 1,
      monthService: april._id,
      date: new Date('2026-11-13T07:00:00Z'),
    })
    await seedPayment({
      ...scope,
      company: other._id,
      invoiceNumber: 2,
      monthService: may._id,
      date: new Date('2026-11-13T09:00:00Z'),
    })
    await seedPayment({
      ...scope,
      company: company._id,
      invoiceNumber: 3,
      monthService: march._id,
      date: new Date('2026-11-13T15:00:00Z'),
    })

    expect(await listNumbers()).toEqual([2, 1, 3])
  })

  it('keeps the creation day above the «За місяць» month by default', async () => {
    const { domain, street, company } = await seedScope({
      companyAdminEmail: 'owner@test.com',
    })
    const scope = {
      domain: domain._id,
      street: street._id,
      company: company._id,
    }
    const [may, march] = await Promise.all(
      ['2026-05', '2026-03'].map((m) => seedMonthService(scope, m))
    )

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      monthService: may._id,
      date: new Date('2026-05-01T07:00:00Z'),
    })
    // A March invoice created later, on 20.05 - the newest creation day wins.
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      monthService: march._id,
      date: new Date('2026-05-20T15:00:00Z'),
    })

    expect(await listNumbers()).toEqual([2, 1])
  })
})

describe('getPayments — opt-in «За місяць» grouping (groupByMonth)', () => {
  const listNumbers = async (query = {}) =>
    (
      await getPayments(
        { limit: '50', skip: '0', groupByMonth: 'true', ...query },
        asGlobalAdmin
      )
    ).data.map((payment: any) => payment.invoiceNumber)

  const seedScoped = async () => {
    const { domain, street, company } = await seedScope({
      companyAdminEmail: 'owner@test.com',
    })
    return { domain: domain._id, street: street._id, company: company._id }
  }

  it('orders months newest first by the month the invoice is for, not by when it was added', async () => {
    const scope = await seedScoped()
    const [may, april, march] = await Promise.all(
      ['2026-05', '2026-04', '2026-03'].map((m) => seedMonthService(scope, m))
    )

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      monthService: may._id,
      date: new Date('2026-05-01T07:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      monthService: april._id,
      date: new Date('2026-04-15T09:00:00Z'),
    })
    // The March invoice is added last of all - it must still sit below April.
    await seedPayment({
      ...scope,
      invoiceNumber: 3,
      monthService: march._id,
      date: new Date('2026-05-20T15:00:00Z'),
    })

    expect(await listNumbers()).toEqual([1, 2, 3])
  })

  it('reads the month service whether its id was stored as a string or an ObjectId', async () => {
    const scope = await seedScoped()
    const [may, april] = await Promise.all(
      ['2026-05', '2026-04'].map((m) => seedMonthService(scope, m))
    )

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      monthService: april._id.toString(),
      date: new Date('2026-06-10T09:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      monthService: may._id,
      date: new Date('2026-05-02T09:00:00Z'),
    })

    expect(await listNumbers()).toEqual([2, 1])
  })

  it('crosses the year boundary: січень 2026 → грудень 2025 → листопад 2025', async () => {
    const scope = await seedScoped()
    const [jan, dec, nov] = await Promise.all(
      ['2026-01', '2025-12', '2025-11'].map((m) => seedMonthService(scope, m))
    )

    // All added on the same day, in the "wrong" order.
    await seedPayment({
      ...scope,
      invoiceNumber: 3,
      monthService: nov._id,
      date: new Date('2026-01-10T15:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      monthService: jan._id,
      date: new Date('2026-01-10T09:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      monthService: dec._id,
      date: new Date('2026-01-10T12:00:00Z'),
    })

    expect(await listNumbers()).toEqual([1, 2, 3])
  })

  it('files an invoice without a month service under the month of its own date', async () => {
    const scope = await seedScoped()
    const october = await seedMonthService(scope, '2026-10')

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      monthService: october._id,
      date: new Date('2026-11-20T09:00:00Z'),
    })
    // No month service, created in November → goes above the October invoice.
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      date: new Date('2026-11-05T09:00:00Z'),
    })

    expect(await listNumbers()).toEqual([2, 1])
  })

  it('keeps the existing day / company / type order inside one month', async () => {
    const scope = await seedScoped()
    const november = await seedMonthService(scope, '2026-11')
    const october = await seedMonthService(scope, '2026-10')

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      type: 'debit',
      monthService: november._id,
      date: new Date('2026-11-10T07:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      type: 'credit',
      monthService: november._id,
      date: new Date('2026-11-10T06:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 3,
      type: 'debit',
      monthService: november._id,
      date: new Date('2026-11-20T07:00:00Z'),
    })
    // October invoice added after all of them.
    await seedPayment({
      ...scope,
      invoiceNumber: 4,
      type: 'debit',
      monthService: october._id,
      date: new Date('2026-11-25T07:00:00Z'),
    })

    // November: 20.11 first, then 10.11 with the credit above its debit.
    expect(await listNumbers()).toEqual([3, 2, 1, 4])
  })

  it('holds the month order across pages', async () => {
    const scope = await seedScoped()
    const [nov, oct] = await Promise.all(
      ['2026-11', '2026-10'].map((m) => seedMonthService(scope, m))
    )

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      monthService: nov._id,
      date: new Date('2026-11-02T09:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      monthService: nov._id,
      date: new Date('2026-11-01T09:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 3,
      monthService: oct._id,
      date: new Date('2026-11-24T09:00:00Z'),
    })

    expect(await listNumbers({ limit: '2', skip: '0' })).toEqual([1, 2])
    expect(await listNumbers({ limit: '2', skip: '2' })).toEqual([3])
  })

  it('leaves the manual «За місяць» filter working: only the picked months, still ordered', async () => {
    const scope = await seedScoped()
    const [nov, oct, sep] = await Promise.all(
      ['2026-11', '2026-10', '2026-09'].map((m) => seedMonthService(scope, m))
    )

    await seedPayment({
      ...scope,
      invoiceNumber: 1,
      monthService: nov._id,
      date: new Date('2026-11-02T09:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 2,
      monthService: oct._id.toString(),
      date: new Date('2026-11-20T09:00:00Z'),
    })
    await seedPayment({
      ...scope,
      invoiceNumber: 3,
      monthService: sep._id,
      date: new Date('2026-11-21T09:00:00Z'),
    })

    expect(await listNumbers({ serviceIds: `${oct._id},${sep._id}` })).toEqual([
      2, 3,
    ])
    expect(
      await listNumbers({ year: 2026, month: 10, dateField: 'date' })
    ).toEqual([2])
    // Same filter with the button off: ordered by creation day again.
    expect(
      await listNumbers({
        serviceIds: `${oct._id},${sep._id}`,
        groupByMonth: 'false',
      })
    ).toEqual([3, 2])
  })
})

describe('getPayments — scoped filters reach the aggregation stages', () => {
  it('returns a domain admin their payments and the matching totals', async () => {
    const adminEmail = 'domain-admin@test.com'
    const { domain, street, company } = await seedScope({
      companyAdminEmail: adminEmail,
      domainAdminEmail: adminEmail,
    })
    const scope = {
      domain: domain._id,
      street: street._id,
      company: company._id,
    }

    await seedPayment({ ...scope, invoiceNumber: 1, type: 'debit' })
    await seedPayment({ ...scope, invoiceNumber: 2, type: 'credit' })

    const result = await getPayments(
      { limit: '10', skip: '0' },
      {
        isGlobalAdmin: false,
        isDomainAdmin: true,
        isUser: false,
        user: { email: adminEmail },
      }
    )

    expect(result.data).toHaveLength(2)
    expect(result.totalPayments).toMatchObject({ debit: 100, credit: 100 })
  })

  it('scopes an ordinary user the same way', async () => {
    const userEmail = 'user@test.com'
    const { domain, street, company } = await seedScope({
      companyAdminEmail: userEmail,
    })
    const scope = {
      domain: domain._id,
      street: street._id,
      company: company._id,
    }

    await seedPayment({ ...scope, invoiceNumber: 1, type: 'debit' })

    const result = await getPayments(
      { limit: '10', skip: '0' },
      {
        isGlobalAdmin: false,
        isDomainAdmin: false,
        isUser: true,
        user: { email: userEmail },
      }
    )

    expect(result.data).toHaveLength(1)
    expect(result.totalPayments).toMatchObject({ debit: 100 })
  })
})

describe('duplicatePayments — send status', () => {
  const asGlobalAdmin = {
    isGlobalAdmin: true,
    isDomainAdmin: false,
    user: { email: 'admin@test.com' },
  }

  async function seedWithStatus(status?: PaymentStatus) {
    const { domain, street, company } = await seedScope({
      companyAdminEmail: 'company@test.com',
    })
    const source = await seedPayment({
      domain: domain._id,
      street: street._id,
      company: company._id,
      invoiceNumber: 1,
    })
    if (status) await Payment.updateOne({ _id: source._id }, { status })
    return source
  }

  async function duplicateOne(sourceId: string) {
    const { createdIds } = await duplicatePayments([sourceId], asGlobalAdmin)
    expect(createdIds).toHaveLength(1)
    return Payment.findById(createdIds[0]).lean()
  }

  it('a copy of a sent invoice starts as draft, the original stays sent', async () => {
    const source = await seedWithStatus(PaymentStatus.Sent)

    const copy = await duplicateOne(source._id.toString())

    expect(copy.status).toBe(PaymentStatus.Draft)
    const original = await Payment.findById(source._id).lean()
    expect(original.status).toBe(PaymentStatus.Sent)
    expect(original.invoiceNumber).toBe(1)
  })

  it('a copy of a draft invoice stays draft', async () => {
    const source = await seedWithStatus()

    const copy = await duplicateOne(source._id.toString())

    expect(copy.status).toBe(PaymentStatus.Draft)
  })

  it('a copy is marked sent once it is actually sent, apart from the original', async () => {
    const source = await seedWithStatus()
    const copy = await duplicateOne(source._id.toString())

    await Payment.updateOne({ _id: copy._id }, { status: PaymentStatus.Sent })

    const [sentCopy, original] = await Promise.all([
      Payment.findById(copy._id).lean(),
      Payment.findById(source._id).lean(),
    ])
    expect(sentCopy.status).toBe(PaymentStatus.Sent)
    expect(original.status).toBe(PaymentStatus.Draft)
  })
})

// The payments table sends several ids as one comma-joined value: RTK Query
// serializes `streetIds: [a, b]` through URLSearchParams as `streetIds=a,b`.
// getPayments once passed that raw string into `$in` (`streetIds` instead of
// the parsed `streetsIds`), so filtering by two or more streets failed the
// cast; the user branch did the same with `domainIds`. A single id hid the
// bug, so every case here uses at least two.
describe('getPayments — several ids from the query string', () => {
  const ownerEmail = 'owner@test.com'

  const contexts = {
    'global admin': {
      isGlobalAdmin: true,
      isDomainAdmin: false,
      isUser: false,
      user: { email: 'globalAdmin@test.com' },
    },
    'domain admin': {
      isGlobalAdmin: false,
      isDomainAdmin: true,
      isUser: false,
      user: { email: ownerEmail },
    },
    user: {
      isGlobalAdmin: false,
      isDomainAdmin: false,
      isUser: true,
      user: { email: ownerEmail },
    },
  }

  /** One domain, three streets, a company and a payment on each street. */
  async function seedThreeStreets() {
    const streets = await Street.create(
      ['вул. Перша, 1', 'вул. Друга, 2', 'вул. Третя, 3'].map((address) => ({
        address,
        city: 'Київ',
      }))
    )
    const domain = await Domain.create({
      name: 'Domain with three streets',
      adminEmails: [ownerEmail],
      streets: streets.map((s) => s._id),
      description: 'd',
    })
    for (const [i, street] of streets.entries()) {
      const company = await RealEstate.create({
        domain: domain._id,
        street: street._id,
        companyName: `Company ${i}`,
        description: 'c',
        adminEmails: [ownerEmail],
      })
      await seedPayment({
        domain: domain._id,
        street: street._id,
        company: company._id,
        invoiceNumber: i + 1,
      })
    }
    return streets.map((s) => s._id.toString())
  }

  const invoiceNumbers = (result: { data: { invoiceNumber: number }[] }) =>
    result.data.map((p) => p.invoiceNumber).sort()

  describe.each(Object.entries(contexts))('%s', (_role, context) => {
    it('filters by streets sent as one comma-joined value', async () => {
      const [first, second] = await seedThreeStreets()

      const result = await getPayments(
        { limit: '10', skip: '0', streetIds: `${first},${second}` },
        context
      )

      expect(invoiceNumbers(result)).toEqual([1, 2])
    })

    it('filters by streets sent as repeated params', async () => {
      const [first, , third] = await seedThreeStreets()

      const result = await getPayments(
        { limit: '10', skip: '0', streetIds: [first, third] },
        context
      )

      expect(invoiceNumbers(result)).toEqual([1, 3])
    })
  })

  it('narrows a user to several domains sent as one comma-joined value', async () => {
    const seeded = []
    for (const i of [1, 2, 3]) {
      const scope = await seedScope({ companyAdminEmail: ownerEmail })
      await seedPayment({
        domain: scope.domain._id,
        street: scope.street._id,
        company: scope.company._id,
        invoiceNumber: i,
      })
      seeded.push(scope.domain._id.toString())
    }

    const result = await getPayments(
      { limit: '10', skip: '0', domainIds: `${seeded[0]},${seeded[2]}` },
      contexts.user
    )

    expect(invoiceNumbers(result)).toEqual([1, 3])
  })
})
