import VarcharFieldView from 'views/fields/varchar';
import {phoneParts} from 'modules/espo-notes/utils';

export default class extends VarcharFieldView {
    listTemplate = 'espo-notes:fields/phone-number';
    detailTemplate = 'espo-notes:fields/phone-number';

    data() {
        return {...super.data(), phoneParts: phoneParts(this.model.get(this.name))};
    }
}
