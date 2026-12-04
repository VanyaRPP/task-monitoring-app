// Match real-estates the current user is allowed to see:
// global admin sees all; otherwise pass if user's email is listed either on
// the real-estate (USER access) or on its parent domain (DOMAIN_ADMIN access).
const visibleRealEstateMatch = (isGlobalAdmin, email) => ({
  $match: {
    $expr: {
      $or: [
        { $eq: [isGlobalAdmin, true] },
        { $in: [email, { $ifNull: ['$adminEmails', []] }] },
        { $in: [email, { $ifNull: ['$domainDetails.adminEmails', []] }] },
      ],
    },
  },
})

export function getDomainsPipeline(
  isGlobalAdmin,
  email,
  filteredCompanys = null,
  filteredStreets = null,
  includeArchived = false
) {
  return [
    {
      $match: {
        $expr: {
          $cond: [
            { $eq: [filteredCompanys, null] },
            true,
            { $in: ['$_id', filteredCompanys] },
          ],
        },
      },
    },
    {
      $match: {
        $expr: {
          $cond: [
            { $eq: [filteredStreets, null] },
            true,
            { $in: ['$street', filteredStreets] },
          ],
        },
      },
    },
    {
      $lookup: {
        from: 'domains',
        localField: 'domain',
        foreignField: '_id',
        as: 'domainDetails',
      },
    },
    {
      $unwind: '$domainDetails',
    },
    visibleRealEstateMatch(isGlobalAdmin, email),
    {
      $group: {
        _id: '$domain',
        domainDetails: { $first: '$domainDetails' },
      },
    },
    ...(includeArchived
      ? []
      : [
          {
            $match: {
              $expr: {
                $ne: ['$domainDetails.archived', true],
              },
            },
          },
        ]),
    {
      $project: {
        'domainDetails.name': 1,
        'domainDetails._id': 1,
        'domainDetails.archived': 1,
      },
    },
  ]
}

export function getRealEstatesPipeline({
  isGlobalAdmin,
  distinctedDomainsIds,
  distinctedStreetsIds,
  group,
  archived,
}) {
  const pipeline: any[] = [
    {
      $group: {
        _id: `$${group}`,
      },
    },
    {
      $lookup: {
        from: 'realestates',
        localField: '_id',
        foreignField: '_id',
        as: 'companyDetails',
      },
    },
    {
      $unwind: '$companyDetails',
    },
    {
      $match: {
        $expr: {
          $and: [
            { $in: ['$companyDetails.domain', distinctedDomainsIds] },
            {
              $cond: [
                { $eq: [distinctedStreetsIds, null] },
                true,
                { $in: ['$companyDetails.street', distinctedStreetsIds] },
              ],
            },
          ],
        },
      },
    },
  ]

  if (archived === true || archived === 'true') {
    pipeline.push({
      $match: { 'companyDetails.archived': true },
    })
  }
  if (archived === false || archived === 'false') {
    pipeline.push({
      $match: { 'companyDetails.archived': { $ne: true } },
    })
  }

  pipeline.push({
    $project: {
      'companyDetails.companyName': 1,
      'companyDetails._id': 1,
      'companyDetails.archived': 1,
    },
  })

  return pipeline
}

export function getStreetsPipeline(
  isGlobalAdmin,
  email,
  filteredCompanys = null,
  filteredDomains = null
) {
  const pipeline = [
    {
      $match: {
        $expr: {
          $cond: [
            { $eq: [filteredCompanys, null] },
            true,
            { $in: ['$_id', filteredCompanys] },
          ],
        },
      },
    },
    {
      $match: {
        $expr: {
          $cond: [
            { $eq: [filteredDomains, null] },
            true,
            { $in: ['$domain', filteredDomains] },
          ],
        },
      },
    },
    {
      $lookup: {
        from: 'domains',
        localField: 'domain',
        foreignField: '_id',
        as: 'domainDetails',
      },
    },
    {
      $unwind: '$domainDetails',
    },
    visibleRealEstateMatch(isGlobalAdmin, email),
    {
      $lookup: {
        from: 'streets',
        localField: 'street',
        foreignField: '_id',
        as: 'streetData',
      },
    },
    {
      $unwind: '$streetData',
    },
    {
      $project: {
        'streetData.address': 1,
        'streetData.city': 1,
        'streetData._id': 1,
      },
    },
  ]

  return pipeline
}
