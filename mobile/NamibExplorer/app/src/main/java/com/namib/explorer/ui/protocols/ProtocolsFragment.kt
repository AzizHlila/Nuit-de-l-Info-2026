package com.namib.explorer.ui.protocols

import android.os.Bundle
import android.view.View
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.recyclerview.widget.LinearLayoutManager
import com.namib.explorer.R
import com.namib.explorer.data.models.MissionState
import com.namib.explorer.databinding.FragmentProtocolsBinding
import com.namib.explorer.ui.common.ChecklistAdapter
import com.namib.explorer.ui.common.StateFragment
import kotlinx.coroutines.launch

class ProtocolsFragment : StateFragment(R.layout.fragment_protocols) {
    private var _binding: FragmentProtocolsBinding? = null
    private val binding get() = _binding!!
    private lateinit var checklistAdapter: ChecklistAdapter

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        _binding = FragmentProtocolsBinding.bind(view)
        checklistAdapter = ChecklistAdapter { viewModel.toggleChecklist(it) }
        binding.checklistList.layoutManager = LinearLayoutManager(requireContext())
        binding.checklistList.adapter = checklistAdapter
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.missionState.collect { render(it) }
            }
        }
    }

    private fun render(state: MissionState) {
        val completed = state.completedChecklistCount
        binding.readinessText.text = state.readiness
        binding.readinessText.setTextColor(ContextCompat.getColor(requireContext(), if (state.readiness == "GO") R.color.green_500 else R.color.red_500))
        binding.readinessDetail.text = "$completed / ${state.checklist.size} checks complete"
        binding.readinessProgress.progress = (completed * 100) / state.checklist.size
        binding.readinessProgress.progressTintList = ContextCompat.getColorStateList(requireContext(), if (state.readiness == "GO") R.color.green_500 else R.color.amber_500)
        binding.checklistCount.text = "%02d / %02d".format(completed, state.checklist.size)
        checklistAdapter.submitList(state.checklist)
    }

    override fun onDestroyView() {
        super.onDestroyView()
        _binding = null
    }
}
