import { redirect } from 'next/navigation';

/** Old link: the form is a dialog on the list now. */
export default function Page() {
  redirect('/site-tree/replanting?form=new');
}
