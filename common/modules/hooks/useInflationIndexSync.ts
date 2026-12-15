import { ServiceType } from '@utils/constants'
import { Form, FormInstance } from 'antd'
import { useEffect, useRef } from 'react'

interface IPriceRow {
  fieldName?: string
  price?: number | null
}

export function useInflationIndexSync(form: FormInstance): void {
  const index = Form.useWatch('inflicionPrice', form) as
    number | null | undefined
  const rows = Form.useWatch('customServices', form) as IPriceRow[] | undefined

  const rowIndex = Array.isArray(rows)
    ? rows.findIndex((row) => row?.fieldName === ServiceType.Inflicion)
    : -1
  const rowPrice = rowIndex >= 0 ? rows[rowIndex]?.price : undefined

  const last = useRef<{ index?: number | null; row?: number | null }>({})

  useEffect(() => {
    const previous = last.current

    if (rowIndex < 0) {
      last.current = { index, row: undefined }
      return
    }

    if (index !== previous.index && index !== rowPrice) {
      form.setFieldValue(['customServices', rowIndex, 'price'], index ?? null)
      last.current = { index, row: index ?? null }
      return
    }

    if (rowPrice !== previous.row && rowPrice !== index) {
      form.setFieldValue('inflicionPrice', rowPrice)
      last.current = { index: rowPrice, row: rowPrice }
      return
    }

    last.current = { index, row: rowPrice }
  }, [form, index, rowIndex, rowPrice])
}
