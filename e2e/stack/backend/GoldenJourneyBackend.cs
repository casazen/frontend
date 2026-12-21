using Casazen.Infrastructure.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;

namespace GoldenJourney;

internal static class GoldenJourneyBackend
{
    public static void Main(string[] args)
    {
        if (args is not [var port, var snapshotDirectory] || !Path.IsPathFullyQualified(snapshotDirectory))
            throw new ArgumentException("Expected a port and an absolute snapshot directory.");

        using var factory = new GoldenJourneyFactory(snapshotDirectory);
        factory.UseKestrel(int.Parse(port, System.Globalization.CultureInfo.InvariantCulture));
        factory.StartServer();
        factory.Services.GetRequiredService<IHostApplicationLifetime>().ApplicationStopping.WaitHandle.WaitOne();
    }
}

internal sealed class GoldenJourneyFactory(string snapshotDirectory) : WebApplicationFactory<global::Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<IStripeSubscriptionSnapshotReader>();
            services.AddScoped<IStripeSubscriptionSnapshotReader>(provider =>
                new GoldenJourneySubscriptions(snapshotDirectory, provider.GetRequiredService<IConfiguration>()));
        });
}

internal sealed class GoldenJourneySubscriptions(string directory, IConfiguration configuration) : IStripeSubscriptionSnapshotReader
{
    public async Task<Stripe.Subscription> GetSubscriptionAsync(string subscriptionId, CancellationToken ct = default)
    {
        const string prefix = "sub_gj_";
        if (!subscriptionId.StartsWith(prefix, StringComparison.Ordinal))
            return await new StripeBillingService(configuration).GetSubscriptionAsync(subscriptionId, ct);
        if (!Guid.TryParseExact(subscriptionId.AsSpan(prefix.Length), "D", out _))
            throw new InvalidDataException("Unexpected Golden Journey subscription ID.");

        var json = await File.ReadAllTextAsync(Path.Combine(directory, subscriptionId + ".json"), ct);
        var subscription = Stripe.Subscription.FromJson(json);
        if (subscription is null || subscription.Object != "subscription" || subscription.Id != subscriptionId || subscription.Livemode)
            throw new InvalidDataException("The Golden Journey subscription snapshot does not match the requested test subscription.");
        return subscription;
    }
}
