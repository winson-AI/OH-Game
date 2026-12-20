import assert from 'node:assert/strict'
import test from 'node:test'
import { publicationNotice, type Publication } from '../harmony/entry/src/main/ets/Publication.ts'

const empty: Publication = {
  owner: '', publisher: '', approvalNumber: '', isbn: '', registration: ''
}

test('an incomplete publication notice never renders placeholder labels or credentials', () => {
  assert.equal(publicationNotice({ ...empty, owner: '  ' }), '')
  const input = { ...empty, owner: '  著作权人测试值 ', bizID: 'internal' }
  assert.equal(publicationNotice(input), '著作权人　著作权人测试值')
})

test('the cover lists public fields only and keeps each value beside its label', () => {
  assert.equal(publicationNotice({
    owner: 'A', publisher: 'B', approvalNumber: 'C', isbn: 'D', registration: 'E'
  }), '著作权人　A\n出版单位　B\n审批文号　C\nISBN　D\n备案号　E')
})
