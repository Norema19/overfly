import { LightningElement, wire } from 'lwc';
import openCases from '@salesforce/apex/CaseBoardController.openCases';
import close from '@salesforce/apex/CaseBoardController.close';

/** The board with open cases on the home page. */
export default class CaseBoard extends LightningElement {
    @wire(openCases) cases;

    async handleClose(event) {
        await close({ caseId: event.target.dataset.id, reason: 'Solved' });
    }
}
