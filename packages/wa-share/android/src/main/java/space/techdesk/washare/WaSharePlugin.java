package space.techdesk.washare;

import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

/**
 * Puts a receipt in one customer's WhatsApp chat, as a document.
 *
 * The share sheet can hand over the file but not pick the person; a wa.me
 * link can pick the person but not carry a file. This does both, the only
 * way Android allows: an ordinary ACTION_SEND aimed at WhatsApp's package,
 * with a "jid" extra naming the chat to open.
 *
 * That extra is not documented by WhatsApp. It has worked for years and may
 * stop. So nothing here throws on failure: every path resolves with a
 * reason, and the JavaScript above falls back to the contact picker and
 * then to the system share sheet. A shop must never tap "send receipt" and
 * get silence.
 *
 * It opens the chat with the document staged. It does NOT send: only the
 * person holding the phone does that, by pressing WhatsApp's own send
 * button. Sending on a shop's behalf needs the WhatsApp Business API, and a
 * button that claimed to without it would be lying.
 */
@CapacitorPlugin(name = "WaShare")
public class WaSharePlugin extends Plugin {

    /** Ordinary WhatsApp first, then Business -- many shops run only Business. */
    private static final String[] PACKAGES = { "com.whatsapp", "com.whatsapp.w4b" };

    private boolean isInstalled(String pkg) {
        PackageManager pm = getContext().getPackageManager();
        try {
            // Deprecated in 33 only in favour of a flags object that says the
            // same thing; the old call still answers correctly everywhere
            // this app runs, and the replacement is not on older phones.
            pm.getPackageInfo(pkg, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        } catch (Exception e) {
            return false;
        }
    }

    /** Which WhatsApp, if any, this phone has. Lets the UI word itself honestly. */
    @PluginMethod
    public void available(PluginCall call) {
        JSArray found = new JSArray();
        for (String pkg : PACKAGES) {
            if (isInstalled(pkg)) found.put(pkg);
        }
        JSObject result = new JSObject();
        result.put("installed", found.length() > 0);
        result.put("packages", found);
        call.resolve(result);
    }

    private void fail(PluginCall call, String reason) {
        JSObject result = new JSObject();
        result.put("ok", false);
        result.put("reason", reason);
        call.resolve(result);
    }

    @PluginMethod
    public void sendDocument(PluginCall call) {
        String path = call.getString("path");
        String mimeType = call.getString("mimeType", "application/pdf");
        String jid = call.getString("jid");
        String text = call.getString("text");

        if (path == null || path.trim().isEmpty()) {
            fail(call, "no-path");
            return;
        }

        String target = null;
        for (String pkg : PACKAGES) {
            if (isInstalled(pkg)) {
                target = pkg;
                break;
            }
        }
        if (target == null) {
            fail(call, "whatsapp-not-installed");
            return;
        }

        Context context = getContext();
        Uri uri;
        try {
            if (path.startsWith("content://")) {
                uri = Uri.parse(path);
            } else {
                File file = new File(path.startsWith("file://") ? Uri.parse(path).getPath() : path);
                if (!file.exists()) {
                    fail(call, "file-missing");
                    return;
                }
                uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
            }
        } catch (IllegalArgumentException e) {
            // The file sits somewhere file_paths.xml does not cover. Nothing
            // the shop can do about it; the caller falls back to the sheet.
            fail(call, "not-shareable");
            return;
        } catch (Exception e) {
            fail(call, "uri-failed");
            return;
        }

        // A chat first. If WhatsApp ever stops honouring "jid" the worst
        // that happens is the contact picker, which is still the receipt in
        // WhatsApp with one extra tap -- so the retry below is a safety net,
        // not an error path.
        if (jid != null && !jid.trim().isEmpty() && startSend(target, uri, mimeType, text, jid)) {
            JSObject result = new JSObject();
            result.put("ok", true);
            result.put("via", "chat");
            result.put("target", target);
            call.resolve(result);
            return;
        }

        if (startSend(target, uri, mimeType, text, null)) {
            JSObject result = new JSObject();
            result.put("ok", true);
            result.put("via", "picker");
            result.put("target", target);
            call.resolve(result);
            return;
        }

        fail(call, "could-not-open");
    }

    private boolean startSend(String pkg, Uri uri, String mimeType, String text, String jid) {
        try {
            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setPackage(pkg);
            intent.setType(mimeType == null ? "application/pdf" : mimeType);
            intent.putExtra(Intent.EXTRA_STREAM, uri);
            if (text != null && !text.isEmpty()) intent.putExtra(Intent.EXTRA_TEXT, text);
            if (jid != null) intent.putExtra("jid", jid);

            // Both of these. The flag alone is not enough on Android 10 and
            // newer, where the receiving app is granted the URI through the
            // clip data rather than the extra.
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                intent.setClipData(ClipData.newRawUri("", uri));
            }
            // And explicitly, because a grant carried on the intent only
            // lasts as long as the activity that received it, and WhatsApp
            // reads the file after the shop has pressed send.
            getContext().grantUriPermission(pkg, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);

            if (getActivity() == null) return false;
            getActivity().startActivity(intent);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
