package syft.cooking.app;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Lets "Import a link" in the app read a recipe the way sharing does: on the phone, where
 * sites see a normal visit, instead of from our server, which many recipe sites block.
 * MainActivity takes it from there (Ollie's reading screen, then the add form).
 */
@CapacitorPlugin(name = "RecipeReader")
public class RecipeReaderPlugin extends Plugin {

    @PluginMethod
    public void read(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.matches("(?i)^https?://\\S+")) {
            call.reject("That doesn't look like a link.", "bad-url");
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (((MainActivity) getActivity()).readRecipe(url)) call.resolve();
            else call.reject("Already reading a recipe.", "busy");
        });
    }

    /** The page has drawn its own reading screen, so the app's can go. */
    @PluginMethod
    public void handOff(PluginCall call) {
        getActivity().runOnUiThread(() -> ((MainActivity) getActivity()).handOff());
        call.resolve();
    }
}
