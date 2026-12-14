import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import {
  IAddRealestateResponse,
  IDeleteRealestateResponse,
  IExtendedArchive,
  IExtendedRealestate,
  IGetMyCompaniesResponse,
  IGetRealestateResponse,
  IRealestate,
} from './realestate.api.types'
import { filterApi } from '@common/api/filterApi/filter.api'
import { customServicesApi } from '@common/api/customServicesApi/customServices.api'
import { isDraftServiceEntry } from '@utils/companyServiceDrafts'

interface IMutationLifecycle {
  dispatch: (action: unknown) => unknown
  queryFulfilled: Promise<unknown>
}

// The company filter is built from the companies, so it has to be refetched.
const invalidateFiltersOnSuccess = async (
  _arg: unknown,
  { dispatch, queryFulfilled }: IMutationLifecycle
): Promise<void> => {
  try {
    await queryFulfilled
    dispatch(filterApi.util.invalidateTags(['Filter']))
  } catch {
    // mutation failed; nothing to invalidate
  }
}

const refreshCatalogAfterDraftServices = async (
  arg: { customServices?: unknown },
  { dispatch, queryFulfilled }: IMutationLifecycle
): Promise<void> => {
  if (
    !Array.isArray(arg?.customServices) ||
    !arg.customServices.some(isDraftServiceEntry)
  ) {
    return
  }
  try {
    await queryFulfilled
    dispatch(customServicesApi.util.invalidateTags(['CustomService']))
  } catch {
    // save failed - nothing was created
  }
}

const onRealEstateSaved = async (
  arg: { customServices?: unknown },
  lifecycle: IMutationLifecycle
): Promise<void> => {
  await Promise.all([
    invalidateFiltersOnSuccess(arg, lifecycle),
    refreshCatalogAfterDraftServices(arg, lifecycle),
  ])
}

export const realestateApi = createApi({
  reducerPath: 'realestateApi',
  refetchOnFocus: true,
  refetchOnReconnect: true,
  tagTypes: ['RealEstate', 'ArchivedApi'],
  baseQuery: fetchBaseQuery({ baseUrl: `/api/` }),
  endpoints: (builder) => ({
    getAllRealEstate: builder.query<
      IGetRealestateResponse,
      {
        limit?: number
        domainId?: string[] | string
        streetId?: string[] | string
        companyId?: string[] | string
        services?: string[] | string
        archived?: boolean
      }
    >({
      query: ({ limit, companyId, domainId, streetId, archived, services }) => {
        return {
          url: `real-estate`,
          params: {
            limit,
            companyId,
            domainId,
            streetId,
            archived,
            services,
          },
        }
      },
      // The bare tag keeps an empty list refetching once a company is added.
      providesTags: (response) =>
        response
          ? [
              'RealEstate',
              ...response.data.flatMap((item) => [
                { type: 'RealEstate' as const, id: item._id },
                { type: 'ArchivedApi' as const, id: item._id },
              ]),
            ]
          : [],
    }),

    getMyCompanies: builder.query<IGetMyCompaniesResponse, void>({
      query: () => ({ url: `real-estate/my` }),
      providesTags: (response) =>
        response
          ? response.data.map((item) => ({
              type: 'RealEstate' as const,
              id: item._id,
            }))
          : [],
    }),

    addRealEstate: builder.mutation<IAddRealestateResponse, IRealestate>({
      query(body) {
        return {
          url: `real-estate`,
          method: 'POST',
          body,
        }
      },
      invalidatesTags: (response) => (response ? ['RealEstate'] : []),
      onQueryStarted: onRealEstateSaved,
    }),
    deleteRealEstate: builder.mutation<
      IDeleteRealestateResponse,
      IExtendedRealestate['_id']
    >({
      query(id) {
        return {
          url: `real-estate/${id}`,
          method: 'DELETE',
        }
      },
      invalidatesTags: (response) => (response ? ['RealEstate'] : []),
      onQueryStarted: invalidateFiltersOnSuccess,
    }),
    editRealEstate: builder.mutation<
      IExtendedRealestate,
      Partial<IExtendedRealestate>
    >({
      query(data) {
        const { _id, ...body } = data
        return {
          url: `real-estate/${_id}`,
          method: 'PATCH',
          body: body,
        }
      },
      invalidatesTags: (response) => (response ? ['RealEstate'] : []),
      onQueryStarted: onRealEstateSaved,
    }),
    updateArchivedItem: builder.mutation<
      IExtendedArchive,
      Partial<IExtendedArchive>
    >({
      query(data) {
        const { _id, ...body } = data
        return {
          url: `archived/${_id}`,
          method: 'PATCH',
          body: body,
        }
      },
      invalidatesTags: (response) => (response ? ['ArchivedApi'] : []),
    }),
  }),
})

export const {
  useDeleteRealEstateMutation,
  useAddRealEstateMutation,
  useGetAllRealEstateQuery,
  useGetMyCompaniesQuery,
  useEditRealEstateMutation,
  useUpdateArchivedItemMutation,
} = realestateApi
