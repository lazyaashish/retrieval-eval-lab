// All documents and binary relevance judgments are fictional fixtures.
export const documents = [
 ['calendar','Calendar sync','Link an external calendar to copy event dates. Disconnect the calendar to stop synchronization.'],
 ['password','Reset password','Request a password reset link from sign in. The password link expires after 30 minutes.'],
 ['invoice','Download invoice','Open billing history to download a PDF invoice for a paid subscription.'],
 ['refund','Request a refund','Contact billing for a refund within fourteen days of a subscription purchase.'],
 ['roles','Workspace roles','Owners can invite members, grant editor access, or remove members from a workspace.'],
 ['offline','Offline access','Enable offline access for a board before leaving the network. Offline access supports viewing, not editing.'],
 ['export','Export boards','Download a board as CSV. The export includes card titles and dates, but not attachments.'],
 ['archive','Restore archived cards','Open archived cards, choose a card and select Restore. Permanently deleted cards cannot be restored.'],
 ['alerts','Notification preferences','Turn off email notifications in account settings. Change notification preferences for each workspace.'],
 ['mfa','Two-factor authentication','Open account security to enable two-factor authentication with a one-time code. Save recovery codes.'],
 ['plan','Change subscription','Open billing to upgrade or downgrade a subscription. The new plan takes effect at the next billing date.'],
 ['delete','Delete a workspace','Only the workspace owner can permanently delete the workspace. Export boards before deletion.'],
].map(([id,title,body])=>({id,title,body}));

export const queries = [
 ['reset password','Direct',['password']],['download invoice','Direct',['invoice']],
 ['request refund after purchase','Direct',['refund']],['invite editor to workspace','Direct',['roles']],
 ['offline board viewing','Direct',['offline']],['download board CSV','Direct',['export']],
 ['restore archived cards','Direct',['archive']],['turn off email notifications','Direct',['alerts']],
 ['enable one-time code for account','Direct',['mfa']],['downgrade subscription plan','Direct',['plan']],
 ['delete workspace permanently','Direct',['delete']],['disconnect calendar sync','Direct',['calendar']],
 ['receipt for membership fee','Synonym',['invoice']],['reimburse my payment','Synonym',['refund']],
 ['work without internet','Synonym',['offline']],['recover shelved tasks','Synonym',['archive']],
 ['mute messages about updates','Synonym',['alerts']],['add a colleague','Synonym',['roles']],
 ['billing subscription invoice or plan change','Multi-topic',['invoice','plan']],
 ['delete workspace and export boards','Multi-topic',['delete','export']],
 ['shipping tracking number','Unsupported',[]],['calendar weather forecast','Unsupported',[]],
 ['print address labels','Unsupported',[]],['refund airline tickets','Unsupported',[]],
].map(([text,category,relevant],i)=>({id:'Q'+String(i+1).padStart(2,'0'),text,category,relevant}));
