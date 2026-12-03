package com.example.sonsoftheforest.ui.cockpit

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.sonsoftheforest.data.model.ChecklistItemDto
import com.example.sonsoftheforest.data.model.TelemetryDto

@Composable
fun CockpitScreen(
    modifier: Modifier = Modifier,
    viewModel: CockpitViewModel = viewModel()
) {
    val state by viewModel.uiState.collectAsState()

    Box(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp)
    ) {
        when {
            state.isLoading -> {
                CircularProgressIndicator(modifier = Modifier.align(Alignment.Center))
            }

            state.errorMessage != null -> {
                Column(
                    modifier = Modifier.align(Alignment.Center),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = "QG Central Offline: ${state.errorMessage}",
                        color = MaterialTheme.colorScheme.error
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Button(onClick = { viewModel.loadCockpitData() }) {
                        Text("Retry Sync")
                    }
                }
            }

            else -> {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    item {
                        Text(
                            text = "NAMIB COCKPIT // MISSION J-121",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold
                        )
                    }

                    state.telemetry?.let { telemetry ->
                        telemetry.alertMessage?.let { alert ->
                            item { AlertBanner(message = alert) }
                        }
                        item { TelemetryCard(telemetry = telemetry) }
                    }

                    item {
                        val doneCount = state.checklist.count { it.isChecked }
                        Text(
                            text = "PRE-RAID CHECKLIST ($doneCount/${state.checklist.size})",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(top = 8.dp)
                        )
                    }

                    items(state.checklist, key = { it.id }) { item ->
                        ChecklistRow(
                            item = item,
                            onToggle = { viewModel.onToggleItem(item.id) }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun AlertBanner(message: String) {
    Card(
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.errorContainer
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Text(
            text = "⚠ ALERT: $message",
            color = MaterialTheme.colorScheme.onErrorContainer,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(14.dp)
        )
    }
}

@Composable
private fun TelemetryCard(telemetry: TelemetryDto) {
    Card(
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceVariant
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("ENVIRONMENT", fontWeight = FontWeight.Bold)
                Text(
                    text = "HEAT RISK: ${telemetry.heatstrokeRisk}",
                    color = if (telemetry.heatstrokeRisk == "HIGH") Color(0xFFD32F2F) else Color(0xFF388E3C),
                    fontWeight = FontWeight.Bold
                )
            }
            Spacer(modifier = Modifier.height(12.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                MetricBox(label = "AIR", value = "${telemetry.airTempC}°C")
                MetricBox(label = "GROUND", value = "${telemetry.groundTempC}°C")
                MetricBox(label = "HUMIDITY", value = "${telemetry.humidityPercent}%")
                MetricBox(label = "WIND", value = "${telemetry.windSpeedKmh} km/h")
            }
        }
    }
}

@Composable
private fun MetricBox(label: String, value: String) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(text = label, style = MaterialTheme.typography.labelSmall)
        Text(text = value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun ChecklistRow(
    item: ChecklistItemDto,
    onToggle: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onToggle() }
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(12.dp)
        ) {
            Checkbox(
                checked = item.isChecked,
                onCheckedChange = { onToggle() }
            )
            Spacer(modifier = Modifier.width(8.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = item.title,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = "${item.category} • ${item.detail}",
                    style = MaterialTheme.typography.bodySmall
                )
            }
        }
    }
}