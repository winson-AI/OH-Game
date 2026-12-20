// Public, verified publication details only. Never put a bizID or a service
// credential in a client resource. Blank fields are not rendered.
export interface Publication {
  owner: string
  publisher: string
  approvalNumber: string
  isbn: string
  registration: string
}

export const publication: Publication = {
  owner: '', publisher: '', approvalNumber: '', isbn: '', registration: ''
}

export function publicationNotice(info: Publication): string {
  const fields: string[] = []
  if (info.owner.trim()) fields.push('著作权人　' + info.owner.trim())
  if (info.publisher.trim()) fields.push('出版单位　' + info.publisher.trim())
  if (info.approvalNumber.trim()) fields.push('审批文号　' + info.approvalNumber.trim())
  if (info.isbn.trim()) fields.push('ISBN　' + info.isbn.trim())
  if (info.registration.trim()) fields.push('备案号　' + info.registration.trim())
  return fields.join('\n')
}
