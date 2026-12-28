import {
  useAddDomainMutation,
  useEditDomainMutation,
  useGetDomainsQuery,
  useGetDomainTypeTemplatesQuery,
} from '@common/api/domainApi/domain.api'
import { Form, message } from 'antd'
import React, { FC, useEffect, useMemo, useState } from 'react'
import {
  IAddDomainResponse,
  IExtendedDomain,
} from '@common/api/domainApi/domain.api.types'
import DomainForm from './DomainForm'
import Modal from '../../ModalWindow'
import { useGetCurrentUserQuery } from '@common/api/userApi/user.api'
import { useEditRealEstateMutation } from '@common/api/realestateApi/realestate.api'
import { filterChangedCompaniesAreas } from './areasFilter'

interface Props {
  currentDomain: IExtendedDomain
  closeModal: (createdDomain?: IExtendedDomain) => void
  editable: boolean
  /** Prefills a new domain (no `currentDomain`); saving creates it. */
  draft?: DomainDraft
}

export interface DomainDraft {
  name: string
  adminEmails?: string[]
  iban?: string
  rnokpp?: string
  mfo?: string
  description?: string
}

const DomainModal: FC<Props> = ({
  currentDomain,
  closeModal,
  editable,
  draft,
}) => {
  const [form] = Form.useForm()
  const [isValueChanged, setIsValueChanged] = useState(false)
  const [addDomainEstate, { isLoading: isAdding }] = useAddDomainMutation()
  const [editDomain, { isLoading: isEditing }] = useEditDomainMutation()
  const { data: domains } = useGetDomainsQuery({})
  const { data: user } = useGetCurrentUserQuery()
  const [editRealEstate] = useEditRealEstateMutation()
  const { data: templates = [] } = useGetDomainTypeTemplatesQuery(undefined, {
    skip: !editable,
  })

  const defaultTemplateId = useMemo(
    () => templates.find((t) => t.isBuiltIn && t.name === 'Комунальні')?._id,
    [templates]
  )

  const domainTypeTemplateId = Form.useWatch('domainTypeTemplateId', form)
  const currentTemplate = templates.find(
    (template) => template._id === domainTypeTemplateId
  )
  const shouldShowAreaCalculation = ['utility', 'real-estate'].includes(
    currentTemplate?.category
  )

  useEffect(() => {
    const templateId =
      currentDomain?.domainTypeTemplateId || defaultTemplateId || null

    let customServices = currentDomain?.customServices ?? []
    if (!customServices.length && templateId) {
      const tpl = templates.find((t) => t._id === templateId)
      if (tpl) {
        customServices = tpl.groups.map((g) => ({
          groupName: g.groupName,
          services: g.serviceIds.map(String),
        }))
      }
    }

    const source = currentDomain ?? draft
    form.setFieldsValue({
      name: source?.name || '',
      adminEmails: currentDomain
        ? currentDomain.adminEmails
        : [
            ...new Set([
              ...(user?.email ? [user.email] : []),
              ...(draft?.adminEmails ?? []),
            ]),
          ],
      streets:
        currentDomain?.streets.map((i: any) => ({
          value: i._id,
          label: `${i.address} (м. ${i.city})`,
        })) || [],
      description: source?.description || '',
      defaultTemplate: currentDomain?.defaultTemplate || null,
      IEName: currentDomain?.IEName || '',
      domainBankToken: currentDomain?.domainBankToken || '',
      mfo: source?.mfo || '',
      rnokpp: source?.rnokpp || '',
      iban: source?.iban || '',
      domainTypeTemplateId: templateId,
      customServices,
      disabledServiceIds: currentDomain?.disabledServiceIds ?? [],
      hideQuantityAndPrice: currentDomain?.hideQuantityAndPrice ?? false,
    })
  }, [currentDomain, draft, form, user, templates, defaultTemplateId])

  const handleSubmit = async () => {
    await form.validateFields()
    const formData = form.getFieldsValue(true)

    if (
      !currentDomain &&
      domains?.some((domain) => domain.name === formData.name)
    ) {
      message.error({
        content:
          'Помилка при додаванні надавача послуг!  Домен з такою назвою вже існує!',
        duration: 4,
        style: { marginTop: '20vh', fontSize: '2rem', zIndex: 9999 },
      })
      return
    }

    const domainData = {
      name: formData.name,
      adminEmails: formData.adminEmails,
      streets: formData.streets.some((i: any) => i.value)
        ? formData.streets.map((i: any) => i.value)
        : formData.streets,
      description: formData.description,
      defaultTemplate: formData.defaultTemplate || undefined,
      IEName: formData.IEName,
      domainBankToken: formData.domainBankToken || [],
      mfo: formData.mfo,
      rnokpp: formData.rnokpp,
      iban: formData.iban,
      customServices: formData.customServices,
      disabledServiceIds: formData.disabledServiceIds ?? [],
      hideQuantityAndPrice: formData.hideQuantityAndPrice === true,
      domainTypeTemplateId: formData.domainTypeTemplateId || undefined,
    }

    const response = currentDomain
      ? await editDomain({ _id: currentDomain?._id, ...domainData })
      : await addDomainEstate(domainData)

    if ('data' in response) {
      const changedCompaniesAreas = filterChangedCompaniesAreas(
        formData.companiesAreas
      )

      if (changedCompaniesAreas.length > 0) {
        try {
          await Promise.all(
            changedCompaniesAreas.map((company) =>
              editRealEstate({
                _id: company._id,
                totalArea: company.area,
                rentPart: company.rentPart,
              }).unwrap()
            )
          )
        } catch (e) {
          console.error('Помилка при збереженні площ компаній:', e)
          return message.error('Виникла помилка при оновленні даних площ')
        }
      }

      const createdDomain =
        !currentDomain && 'data' in response
          ? (response.data as IAddDomainResponse)?.data
          : undefined

      closeModal(createdDomain)
      setIsValueChanged(false)
      form.resetFields()
      message.success(currentDomain ? 'Збережено' : 'Додано')
    } else {
      const action = currentDomain ? 'збереженні' : 'додаванні'
      message.error(`Помилка при ${action} надавача послуг`)
    }
  }

  return (
    <Modal
      open={true}
      width={1000}
      title={'Надавачі послуг'}
      onOk={handleSubmit}
      changed={() => isValueChanged}
      onCancel={closeModal}
      okText={currentDomain ? 'Зберегти' : 'Додати'}
      cancelText={'Відміна'}
      okButtonProps={{ style: { ...(!editable && { display: 'none' }) } }}
      preview={!editable}
      confirmLoading={isAdding || isEditing}
    >
      <DomainForm
        form={form}
        editable={editable}
        setIsValueChanged={setIsValueChanged}
        domainId={currentDomain?._id}
        shouldShowAreaCalculation={shouldShowAreaCalculation}
      />
    </Modal>
  )
}

export default DomainModal
